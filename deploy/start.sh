#!/usr/bin/env bash
# Render start command for the PocketBase service (see deploy/render.yaml).
#
# Render's free disk is ephemeral, so on every (re)deploy the database is gone.
# This script restores the newest encrypted backup that has user data from the
# private GitHub backup repo when there is no database, bootstraps a superuser
# on a truly fresh start, then serves PocketBase with the committed migrations
# and hooks.
#
# Required env (all optional except PORT, which Render sets):
#   BACKUP_REPO           "owner/private-backup-repo" (not a GitHub URL)
#   BACKUP_READ_TOKEN     fine-grained token, contents: read, backup repo only
#   BACKUP_PASSPHRASE     openssl passphrase used by .github/workflows/backup.yml
#   BACKUP_RELEASE_TAG    optional override: restore this exact tag (leave unset for newest)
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

# Tolerate a pasted GitHub URL (or trailing slash / .git) in BACKUP_REPO.
BACKUP_REPO="${BACKUP_REPO:-}"
for prefix in https://github.com/ http://github.com/ https://www.github.com/ http://www.github.com/ github.com/; do
  BACKUP_REPO="${BACKUP_REPO#"$prefix"}"
done
BACKUP_REPO="${BACKUP_REPO%/}"
BACKUP_REPO="${BACKUP_REPO%.git}"

log() { echo "[start.sh] $*" >&2; }

# Prints the number of rows in users, or nothing on failure.
count_users() {
  node --no-warnings -e '
    const { DatabaseSync } = require("node:sqlite");
    const db = new DatabaseSync(process.argv[1], { readOnly: true });
    const row = db.prepare("SELECT COUNT(*) AS c FROM users").get();
    db.close();
    console.log(Number(row.c ?? 0));
  ' "$1" 2>/dev/null || true
}

# Downloads releases newest-first (or the pinned BACKUP_RELEASE_TAG) and restores
# the newest backup that contains at least one user account. Never overwrites an
# existing PB_DIR/data.db.
restore_from_backup() {
  local tmp release_status releases_url node_out tag asset_url location users
  tmp=$(mktemp -d)
  if [ -n "${BACKUP_RELEASE_TAG:-}" ]; then
    releases_url="https://api.github.com/repos/${BACKUP_REPO}/releases/tags/${BACKUP_RELEASE_TAG}"
  else
    releases_url="https://api.github.com/repos/${BACKUP_REPO}/releases?per_page=48"
  fi

  # The token is handed to curl on stdin (--config -), never as a command-line
  # argument, and is never forwarded to the redirect target.
  release_status=$(curl -sS --max-time 30 -o "$tmp/releases.json" -w '%{http_code}' --config - <<EOF
url = "${releases_url}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/vnd.github+json"
EOF
) || { log "ERROR: could not reach GitHub to list releases of ${BACKUP_REPO}"; rm -rf "$tmp"; return 1; }

  # 404 can mean "no releases yet" OR a wrong repo/token/tag (which would silently
  # start empty), so verify the repo itself is readable before treating it as fresh.
  if [ "$release_status" = "404" ]; then
    repo_status=$(curl -sS --max-time 30 -o /dev/null -w '%{http_code}' --config - <<EOF
url = "https://api.github.com/repos/${BACKUP_REPO}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/vnd.github+json"
EOF
) || { log "ERROR: could not reach GitHub to verify ${BACKUP_REPO}"; rm -rf "$tmp"; return 1; }
    if [ "$repo_status" = "200" ] && [ -z "${BACKUP_RELEASE_TAG:-}" ]; then
      log "No backup releases exist yet in ${BACKUP_REPO}; starting fresh"
      rm -rf "$tmp"; return 2
    fi
    if [ "$repo_status" = "200" ]; then
      log "ERROR: backup release tag '${BACKUP_RELEASE_TAG}' not found in ${BACKUP_REPO}"
    else
      log "ERROR: cannot read ${BACKUP_REPO} (HTTP ${repo_status}); check BACKUP_REPO is 'owner/repo' and BACKUP_READ_TOKEN has access"
    fi
    rm -rf "$tmp"; return 1
  fi
  if [ "$release_status" != "200" ]; then
    log "ERROR: GitHub returned HTTP ${release_status} listing releases of ${BACKUP_REPO} (token expired or wrong repo?)"
    rm -rf "$tmp"; return 1
  fi

  node_out=$(node -e '
let s = "";
process.stdin.on("data", (d) => (s += d)).on("end", () => {
  try {
    const data = JSON.parse(s);
    const list = Array.isArray(data) ? data : [data];
    const usable = list.filter((r) => r && !r.draft && !r.prerelease && r.assets && r.assets[0]);
    if (usable.length === 0) { console.log(Array.isArray(data) ? "__NO_RELEASES__" : "__NO_ASSET__"); return; }
    for (const r of usable) console.log(`${r.tag_name}\t${r.assets[0].url}`);
  } catch {
    console.log("__PARSE_ERROR__");
  }
});' < "$tmp/releases.json")
  if [ "$node_out" = "__NO_RELEASES__" ]; then
    log "No backup releases exist yet in ${BACKUP_REPO}; starting fresh"
    rm -rf "$tmp"; return 2
  fi
  if [ -z "$node_out" ] || [ "$node_out" = "__NO_ASSET__" ] || [ "$node_out" = "__PARSE_ERROR__" ]; then
    log "ERROR: no backup asset found in ${BACKUP_REPO}"
    rm -rf "$tmp"; return 1
  fi

  while IFS=$'\t' read -r tag asset_url; do
    [ -n "$tag" ] || continue
    rm -rf "$tmp/pb_data" "$tmp/backup.zip.enc" "$tmp/backup.zip"

    # The asset endpoint answers 302 with a signed URL; follow it ourselves so the
    # GitHub token is only sent to api.github.com.
    location=$(curl -fsS --max-time 30 -o /dev/null -w '%{redirect_url}' --config - <<EOF
url = "${asset_url}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/octet-stream"
EOF
) || { log "ERROR: could not resolve backup asset URL for ${tag}"; rm -rf "$tmp"; return 1; }

    if [ -n "$location" ]; then
      curl -fsS --max-time 120 -o "$tmp/backup.zip.enc" "$location" || { log "ERROR: backup asset download failed for ${tag}"; rm -rf "$tmp"; return 1; }
    else
      curl -fsS --max-time 120 --config - -o "$tmp/backup.zip.enc" <<EOF || { log "ERROR: backup asset download failed for ${tag}"; rm -rf "$tmp"; return 1; }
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

    if ! unzip -q "$tmp/backup.zip" -d "$tmp/pb_data" || [ ! -s "$tmp/pb_data/data.db" ]; then
      log "Skipping backup ${tag}: archive has no readable data.db"
      continue
    fi

    # Ignore empty/fresh snapshots so the newest good backup is restored automatically.
    users=$(count_users "$tmp/pb_data/data.db")
    if ! [[ "$users" =~ ^[0-9]+$ ]]; then
      log "Skipping backup ${tag}: could not count user accounts"
      continue
    fi
    if [ "$users" -eq 0 ]; then
      log "Skipping empty backup ${tag} (0 user accounts)"
      continue
    fi

    # Re-check right before copying: never overwrite a database that appeared meanwhile.
    if [ -s "$PB_DIR/data.db" ]; then
      log "Database exists after all; keeping it and discarding the backup copy"
      rm -rf "$tmp"; return 0
    fi
    mkdir -p "$PB_DIR" || { log "ERROR: could not create $PB_DIR"; rm -rf "$tmp"; return 1; }
    cp -a "$tmp/pb_data/." "$PB_DIR/" || { log "ERROR: could not copy restored database into $PB_DIR"; rm -rf "$tmp"; return 1; }
    rm -rf "$tmp"
    log "Restored database from ${tag} in ${BACKUP_REPO} (${users} user account(s))"
    return 0
  done <<< "$node_out"

  log "ERROR: no usable backup with user accounts found in ${BACKUP_REPO}"
  rm -rf "$tmp"; return 1
}

if [ ! -s "$PB_DIR/data.db" ]; then
  if [ -n "${BACKUP_REPO:-}" ] && ! [[ "$BACKUP_REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]; then
    log "ERROR: BACKUP_REPO must be 'owner/repo' (for example DevendraBhoraniya/budgetbuddy-backups), not a URL: ${BACKUP_REPO}"
    exit 1
  fi
  if [ -n "${BACKUP_REPO:-}" ] && [ -n "${BACKUP_READ_TOKEN:-}" ] && [ -n "${BACKUP_PASSPHRASE:-}" ]; then
    restore_rc=1
    for attempt in 1 2 3; do
      restore_from_backup && { restore_rc=0; break; }
      restore_rc=$?
      [ "$restore_rc" -eq 2 ] && { restore_rc=0; break; }
      log "Restore attempt ${attempt}/3 failed; retrying in 5s..."
      sleep 5
    done
    if [ "$restore_rc" -ne 0 ]; then
      log "ERROR: no database on disk and restore from backup failed. Refusing to start with an empty database (the next backup would replace good data). Fix the Render env/secrets, then redeploy."
      exit 1
    fi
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