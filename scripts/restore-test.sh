#!/usr/bin/env bash
# Verifies that the newest encrypted backup in the private GitHub repo can be
# restored: downloads it, decrypts it, unpacks it into a temp directory and
# checks the database opens and contains the expected collections.
#
# Usage (from the repo root):
#   BACKUP_REPO=owner/repo \
#   BACKUP_READ_TOKEN=github_pat_... \
#   BACKUP_PASSPHRASE='...' \
#   bash scripts/restore-test.sh
#
# Optional:
#   BACKUP_RELEASE_TAG  check this release tag instead of the newest
#   PB_BIN   path to a PocketBase binary (default ./pocketbase/pocketbase;
#            on Windows use ./pocketbase/pocketbase.exe). Only used as a
#            fallback when sqlite3 is not installed.
#
# Never prints secrets or database contents. Exits non-zero on any failure.
set -euo pipefail

: "${BACKUP_REPO:?Set BACKUP_REPO (owner/repo of the private backup repo)}"
: "${BACKUP_READ_TOKEN:?Set BACKUP_READ_TOKEN (fine-grained token, contents: read)}"
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE (must match the backup workflow)}"
PB_BIN="${PB_BIN:-./pocketbase/pocketbase}"
# Must match OPENSSL_FLAGS in deploy/start.sh and .github/workflows/backup.yml.
OPENSSL_FLAGS=(-aes-256-cbc -pbkdf2 -iter 100000)
EXPECTED_TABLES=(users categories transactions budgets savings_goals bill_reminders)

log() { echo "[restore-test] $*" >&2; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# --- Download the newest (or pinned) release asset (token via stdin) ----------
release_path=latest
if [ -n "${BACKUP_RELEASE_TAG:-}" ]; then
  release_path="tags/${BACKUP_RELEASE_TAG}"
fi
release_json=$(curl -fsS --max-time 30 --config - <<EOF
url = "https://api.github.com/repos/${BACKUP_REPO}/releases/${release_path}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/vnd.github+json"
EOF
)

asset_url=$(printf '%s' "$release_json" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).assets?.[0]?.url??"")}catch{console.log("")}})')
[ -n "$asset_url" ] || { log "FAIL: no backup asset in the latest release of $BACKUP_REPO"; exit 1; }
log "Found asset in latest release."

# The asset endpoint 302s to a signed URL; resolve it ourselves so the token
# is only ever sent to api.github.com.
location=$(curl -fsS --max-time 30 -o /dev/null -w '%{redirect_url}' --config - <<EOF
url = "${asset_url}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/octet-stream"
EOF
)

if [ -n "$location" ]; then
  curl -fsS --max-time 120 -o "$tmp/backup.zip.enc" "$location"
else
  curl -fsS --max-time 120 --config - -o "$tmp/backup.zip.enc" <<EOF || { log "FAIL: backup asset download failed"; exit 1; }
url = "${asset_url}"
header = "Authorization: Bearer ${BACKUP_READ_TOKEN}"
header = "Accept: application/octet-stream"
EOF
fi
test -s "$tmp/backup.zip.enc" || { log "FAIL: downloaded asset is empty"; exit 1; }

# --- Decrypt and unpack -------------------------------------------------------
openssl enc -d "${OPENSSL_FLAGS[@]}" -pass env:BACKUP_PASSPHRASE \
  -in "$tmp/backup.zip.enc" -out "$tmp/backup.zip" \
  || { log "FAIL: decryption failed (wrong passphrase or corrupt asset)"; exit 1; }
unzip -q "$tmp/backup.zip" -d "$tmp/pb_data" \
  || { log "FAIL: could not unzip the backup archive"; exit 1; }
[ -s "$tmp/pb_data/data.db" ] || { log "FAIL: archive does not contain a non-empty data.db"; exit 1; }
log "Decrypted and unpacked data.db ($(wc -c < "$tmp/pb_data/data.db") bytes)."

# --- Verify the database opens and has the expected collections --------------
if command -v sqlite3 > /dev/null 2>&1; then
  tables=$(sqlite3 "$tmp/pb_data/data.db" "SELECT name FROM sqlite_master WHERE type='table';")
  for t in "${EXPECTED_TABLES[@]}"; do
    printf '%s\n' "$tables" | grep -qx "$t" || { log "FAIL: missing table '$t'"; exit 1; }
  done
  user_count=$(sqlite3 "$tmp/pb_data/data.db" "SELECT COUNT(*) FROM users;")
  if [ "$user_count" -eq 0 ]; then
    log "FAIL: backup has 0 user accounts (empty/fresh snapshot)."
    exit 1
  fi
  log "PASS: database opens, contains ${EXPECTED_TABLES[*]} and $user_count user account(s)."
else
  log "sqlite3 not found; falling back to booting PocketBase against the restored dir."
  [ -x "$PB_BIN" ] || { log "FAIL: PocketBase binary not found at $PB_BIN (set PB_BIN)"; exit 1; }
  "$PB_BIN" serve --http=127.0.0.1:18099 --dir "$tmp/pb_data" \
    --migrationsDir pocketbase/pb_migrations --hooksDir pocketbase/pb_hooks \
    > "$tmp/pb.log" 2>&1 &
  pb_pid=$!
  healthy=0
  for _ in $(seq 1 30); do
    if curl -fsS --max-time 3 http://127.0.0.1:18099/api/health > /dev/null 2>&1; then
      healthy=1
      break
    fi
    sleep 1
  done
  user_count=""
  if [ "$healthy" -eq 1 ]; then
    user_count=$(curl -fsS --max-time 5 "http://127.0.0.1:18099/api/collections/users/records?perPage=1" \
      | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).totalItems??"")}catch{console.log("")}})' || true)
  fi
  kill "$pb_pid" 2>/dev/null || true
  wait "$pb_pid" 2>/dev/null || true
  if [ "$healthy" -ne 1 ]; then
    log "FAIL: PocketBase did not become healthy against the restored database:"
    cat "$tmp/pb.log" >&2
    exit 1
  fi
  if ! [[ "$user_count" =~ ^[0-9]+$ ]] || [ "$user_count" -eq 0 ]; then
    log "FAIL: database has 0 user accounts (empty/fresh snapshot)."
    exit 1
  fi
  log "PASS: PocketBase opened the restored database, served /api/health and has $user_count user account(s)."
fi