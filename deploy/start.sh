#!/usr/bin/env bash
# Render start command for the PocketBase service (see deploy/render.yaml).
#
# Render's free disk is ephemeral, so on every (re)deploy the database is gone.
# This script restores the newest encrypted backup from the private GitHub
# backup repo when there is no database, bootstraps a superuser on a truly
# fresh start, then serves PocketBase with the committed migrations and hooks.
#
# Required env (all optional except PORT, which Render sets):
#   BACKUP_REPO           "owner/private-backup-repo"
#   BACKUP_READ_TOKEN     fine-grained token, contents: read, backup repo only
#   BACKUP_PASSPHRASE     openssl passphrase used by .github/workflows/backup.yml
#   PB_SUPERUSER_EMAIL    only used when starting with no database at all
#   PB_SUPERUSER_PASSWORD only used when starting with no database at all
#
# Secrets are passed to curl/openssl via stdin and env, never as argv.
set -euo pipefail

PB_DIR=pocketbase/pb_data
PB_BIN=./pocketbase/pocketbase
MIGRATIONS=pocketbase/pb_migrations
HOOKS=pocketbase/pb_hooks
# Must match the encryption flags in .github/workflows/backup.yml.
OPENSSL_FLAGS=(-aes-256-cbc -pbkdf2 -iter 100000)

log() { echo "[start.sh] $*" >&2; }

# Downloads the newest release asset of BACKUP_REPO and unpacks its data.db
# into PB_DIR. Never touches an existing PB_DIR/data.db.
restore_from_backup() {
  local tmp asset_url location
  tmp=$(mktemp -d)

  # Ask GitHub for the newest release; take its first asset (the encrypted zip).
  # The token is handed to curl on stdin (--config -), never as a command-line
  # argument, and is never forwarded to the redirect target.
  local release_json
  release_json=$(curl -fsS --max-time 30 --config - <<EOF
url = "https://api.github.com/repos/${BACKUP_REPO}/releases/latest"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/vnd.github+json"
EOF
) || { log "ERROR: could not list releases of ${BACKUP_REPO}"; rm -rf "$tmp"; return 1; }

  asset_url=$(printf '%s' "$release_json" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).assets?.[0]?.url??"")}catch{console.log("")}})')
  if [ -z "$asset_url" ]; then
    log "ERROR: no backup asset found in the latest release of ${BACKUP_REPO}"
    rm -rf "$tmp"; return 1
  fi

  # The asset endpoint answers 302 with a signed URL; follow it ourselves so the
  # GitHub token is only sent to api.github.com.
  location=$(curl -fsS --max-time 30 -o /dev/null -w '%{redirect_url}' --config - <<EOF
url = "${asset_url}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/octet-stream"
EOF
) || { log "ERROR: could not resolve backup asset URL"; rm -rf "$tmp"; return 1; }

  if [ -n "$location" ]; then
    curl -fsS --max-time 120 -o "$tmp/backup.zip.enc" "$location" || { log "ERROR: backup asset download failed"; rm -rf "$tmp"; return 1; }
  else
    curl -fsS --max-time 120 --config - -o "$tmp/backup.zip.enc" <<EOF || { log "ERROR: backup asset download failed"; rm -rf "$tmp"; return 1; }
url = "${asset_url}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/octet-stream"
EOF
  fi

  if ! openssl enc -d "${OPENSSL_FLAGS[@]}" -pass env:BACKUP_PASSPHRASE \
      -in "$tmp/backup.zip.enc" -out "$tmp/backup.zip" 2>/dev/null; then
    log "ERROR: backup decryption failed (wrong BACKUP_PASSPHRASE or corrupt asset)"
    rm -rf "$tmp"; return 1
  fi

  unzip -q "$tmp/backup.zip" -d "$tmp/pb_data" || { log "ERROR: could not unzip backup"; rm -rf "$tmp"; return 1; }
  if [ ! -s "$tmp/pb_data/data.db" ]; then
    log "ERROR: restored archive does not contain a non-empty data.db"
    rm -rf "$tmp"; return 1
  fi

  # Re-check right before copying: never overwrite a database that appeared meanwhile.
  if [ -s "$PB_DIR/data.db" ]; then
    log "Database exists after all; keeping it and discarding the backup copy"
    rm -rf "$tmp"; return 0
  fi
  mkdir -p "$PB_DIR"
  cp -a "$tmp/pb_data/." "$PB_DIR/"
  rm -rf "$tmp"
  log "Restored database from the newest backup in ${BACKUP_REPO}"
}

if [ ! -s "$PB_DIR/data.db" ]; then
  if [ -n "${BACKUP_REPO:-}" ] && [ -n "${BACKUP_READ_TOKEN:-}" ] && [ -n "${BACKUP_PASSPHRASE:-}" ]; then
    restore_from_backup || log "ERROR: restore failed; starting with a fresh database (this is non-fatal)"
  else
    log "No database found and BACKUP_REPO/BACKUP_READ_TOKEN/BACKUP_PASSPHRASE not set; starting fresh"
  fi
fi

# Fresh start with no backup available: create the superuser from env so the
# admin UI is reachable without manual steps. Skipped when a database exists.
if [ ! -s "$PB_DIR/data.db" ] && [ -n "${PB_SUPERUSER_EMAIL:-}" ] && [ -n "${PB_SUPERUSER_PASSWORD:-}" ]; then
  "$PB_BIN" superuser upsert "$PB_SUPERUSER_EMAIL" "$PB_SUPERUSER_PASSWORD" \
    --dir "$PB_DIR" --migrationsDir "$MIGRATIONS" --hooksDir "$HOOKS"
  log "Superuser upserted for ${PB_SUPERUSER_EMAIL}"
fi

exec "$PB_BIN" serve --http="0.0.0.0:${PORT:-8090}" \
  --dir "$PB_DIR" --migrationsDir "$MIGRATIONS" --hooksDir "$HOOKS"