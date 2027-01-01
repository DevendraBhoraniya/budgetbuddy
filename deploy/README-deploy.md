# Deploying BudgetBuddy without a credit card

Target setup:

| Piece | Host | Cost |
|-------|------|------|
| PocketBase backend | Render free web service | $0 |
| Frontend (static PWA) | Cloudflare Pages **or** Netlify free | $0 |
| Encrypted hourly backups | GitHub Actions → private GitHub repo (releases) | $0 |
| Keep-alive pings | UptimeRobot free monitor | $0 |

> **Honest limits — this is a small-demo setup, not a production financial system.**
> - Render's free disk is **ephemeral**: every redeploy/restart wipes `pb_data`. The start script restores the newest backup automatically, but **up to one hour of data can be lost** (backups run hourly).
> - Render free services spin down after ~15 idle minutes; the first visitor waits for a cold start (keep-alive below mitigates this).
> - GitHub disables scheduled workflows after **60 days of repo inactivity** — any push or one manual run re-enables them.
> - Backups live in a GitHub repo as release assets. That is fine for demo data; for real money data use a proper backup target.

---

## 1. Create the two repositories

1. **App repo** (this project), e.g. `budgetbuddy` — can be private or public.
2. **Backup repo**, e.g. `budgetbuddy-backups` — **must be private**. It stores
   encrypted database snapshots as GitHub release assets. No code goes here;
   the backup workflow creates it empty and only writes releases.

## 2. Create the fine-grained tokens

GitHub → Settings → Developer settings → Fine-grained tokens. Create **two**
tokens, both scoped to the **backup repo only** (Repository access → Only
select repositories → `budgetbuddy-backups`):

| Token | Permissions | Used by |
|-------|-------------|---------|
| `BACKUP_WRITE_TOKEN` | **Contents: Read and write** (nothing else) | `.github/workflows/backup.yml` (creates releases, deletes old ones) |
| `BACKUP_READ_TOKEN` | **Contents: Read only** | `deploy/start.sh` on Render + `scripts/restore-test.sh` |

Also decide a strong **passphrase** (a password-manager generated string, 20+
chars). It encrypts/decrypts the backups with `openssl aes-256-cbc -pbkdf2`.
**If you lose it, the backups are unrecoverable.** Store it in a password
manager, not in this repo.

## 3. PocketBase superuser for backups

The backup workflow authenticates against PocketBase as a superuser. Create a
dedicated one (do not reuse your admin superuser):

1. Open `https://<your-pocketbase>.onrender.com/_/` → superusers.
2. Create e.g. `backup-bot@budgetbuddy.local` with a strong password.
   Record both as `PB_BACKUP_EMAIL` / `PB_BACKUP_PASSWORD`.

## 4. Deploy the backend (Render)

1. Render Dashboard → **New → Blueprint** → connect the app repo. It reads
   `deploy/render.yaml` and creates `budgetbuddy-pb` (PocketBase) and the
   static frontend (skip the frontend here if you deploy it to Cloudflare/Netlify
   instead — just delete that service from the blueprint or ignore it).
2. The build command downloads PocketBase v0.40.6 and **verifies its SHA-256**
   before unzipping (see `deploy/render.yaml`).
3. The start command is `bash deploy/start.sh`, which:
   - restores `pb_data` from the newest encrypted release asset of
     `BACKUP_REPO` when no database exists (never overwrites an existing one),
   - creates the superuser from `PB_SUPERUSER_EMAIL`/`PB_SUPERUSER_PASSWORD`
     when starting completely fresh,
   - then serves with the committed `pb_migrations/` and `pb_hooks/`.
4. In the Render service → **Environment**, set (all optional except the first
   three if you want auto-restore):

   | Key | Value |
   |-----|-------|
   | `BACKUP_REPO` | `owner/budgetbuddy-backups` (**not** a `https://github.com/...` URL) |
   | `BACKUP_READ_TOKEN` | the read-only fine-grained token |
   | `BACKUP_PASSPHRASE` | the shared passphrase |
   | `BACKUP_RELEASE_TAG` | optional override only: restore this exact tag instead of the newest good backup (leave unset normally) |
   | `PB_SUPERUSER_EMAIL` | your main superuser email (fresh-start bootstrap) |
   | `PB_SUPERUSER_PASSWORD` | its password |

5. Health check is `/api/health`. Open `/_/` after the first deploy to confirm
   the superuser exists.

## 5. Deploy the frontend

### Cloudflare Pages (recommended)

1. Workers & Pages → **Create → Pages → Connect to Git** → pick the app repo.
2. Build settings:
   - **Framework preset:** None (or Vite)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Environment variables (Production **and** Preview):
   - `VITE_POCKETBASE_URL` = `https://<your-pocketbase>.onrender.com` (no trailing slash).
     The build **fails fast** if this is missing.
4. Save and deploy. Pages falls back to `index.html` for deep links
   automatically, and `dist/_headers` provides the CSP.

### Netlify (alternative)

1. Add new site → import from Git.
2. Build command `npm run build`, publish directory `dist`.
   (`netlify.toml` provides the SPA fallback for deep links.)
3. Site settings → Environment variables: `VITE_POCKETBASE_URL` as above.

### Security headers / CSP

`dist/_headers` is **generated at build time** by `vite.config.ts` from
`VITE_POCKETBASE_URL`. Cloudflare Pages and Netlify apply it automatically:
`connect-src` allows exactly your PocketBase origin plus
`https://api.frankfurter.app` (currency rates) — nothing else. If you change
the backend URL, rebuild; the headers follow automatically. Render's static
sites do not read `_headers` (their headers are managed in the dashboard).

## 6. GitHub Actions secrets (app repo)

App repo → Settings → Secrets and variables → Actions. Add **repository
secrets**:

| Secret | Value |
|--------|-------|
| `PB_URL` | `https://<your-pocketbase>.onrender.com` |
| `PB_BACKUP_EMAIL` | backup superuser email |
| `PB_BACKUP_PASSWORD` | backup superuser password |
| `BACKUP_REPO` | `owner/budgetbuddy-backups` |
| `BACKUP_WRITE_TOKEN` | the write fine-grained token |
| `BACKUP_PASSPHRASE` | the shared passphrase |

`.github/workflows/backup.yml` then runs **hourly** (`cron: '0 * * * *'`) and
on manual dispatch (Actions → PocketBase Backup → Run workflow). Each run:

1. wakes the Render service (retries up to 2 minutes),
2. authenticates as superuser, `POST /api/backups`, downloads the zip,
3. encrypts with `openssl enc -aes-256-cbc -pbkdf2 -iter 100000` (passphrase
   via env, plaintext deleted immediately),
4. uploads it as a release asset named `backup-<UTC timestamp>` to the private
   backup repo,
5. deletes all but the **newest 48 releases** (~48 hours of history).

Secrets are passed via `env:` only — never as command-line arguments, never
printed. Any failing step fails the job (and GitHub emails you on schedule
failures if notifications are on).

> ⚠️ **60-day rule:** GitHub disables scheduled workflows on repos with no
> activity for 60 days. Push anything (or run the workflow manually) at least
> once every two months, or move the cron elsewhere.

## 7. Keep-alive (UptimeRobot)

Render free spins down after ~15 idle minutes. See `deploy/keep-alive.md` for
full options; the short version:

1. https://uptimerobot.com → free account → **Add New Monitor**.
2. Type `HTTP(s)`, URL `https://<your-pocketbase>.onrender.com/api/health`,
   interval **5 minutes**.

The hourly backup workflow also warms the service, but UptimeRobot keeps it
awake for human visitors in between.

## 8. Testing a full restore

### A. Offline check (any machine with the repo)

```bash
BACKUP_REPO=owner/budgetbuddy-backups \
BACKUP_READ_TOKEN=github_pat_... \
BACKUP_PASSPHRASE='...' \
bash scripts/restore-test.sh
```

It downloads the newest (or `BACKUP_RELEASE_TAG`) asset, decrypts, unpacks into
a temp dir and verifies the database opens, contains `users`, `categories`,
`transactions`, `budgets`, `savings_goals`, `bill_reminders` and has at least
one user account (so empty snapshots fail). Uses `sqlite3` when installed,
otherwise boots a temporary PocketBase and checks `/api/health` and the user
count.

### B. Live check on Render

1. Confirm at least one backup release exists (Actions → PocketBase Backup →
   run once manually if needed).
2. Force the disk wipe: Render dashboard → the `budgetbuddy-pb` service →
   **Manual Deploy → Clear build cache & deploy** (a fresh container means an
   empty `pb_data`).
3. Watch the deploy logs: `deploy/start.sh` prints
   `[start.sh] Restored database from the newest backup in ...`.
4. Open the app, log in with a known user, and confirm recent data is there.
   Data newer than the last backup (up to 1 hour) is gone — that is the
   expected RPO of this setup.

### C. Recovering when the newest backup is empty

A fresh instance that was backed up before the empty-database guard existed
can leave an empty release at the top of the backup repo. Find the last good
release (in the backup repo's Releases, look for the older, larger asset) and
check it offline first:

```bash
BACKUP_REPO=owner/budgetbuddy-backups BACKUP_RELEASE_TAG=backup-20261229T040406Z \
BACKUP_READ_TOKEN=github_pat_... BACKUP_PASSPHRASE='...' bash scripts/restore-test.sh
```

Normally you do not need this: `deploy/start.sh` lists releases newest-first
and automatically restores the newest one that contains at least one user
account. Only set `BACKUP_RELEASE_TAG` in the Render service's Environment if
you want to force one exact older tag; remove it afterwards so automatic
selection resumes.

## 9. Production setup (always on, data persists)

The free setup is for demos only. For real data:

1. **Upgrade the `budgetbuddy-pb` service to a paid instance type** (Render's
   cheapest paid tier). Paid services do not spin down and can attach disks.
   Check Render's current pricing before upgrading.
2. **Add a persistent disk** to `budgetbuddy-pb`:
   - Name: `pb_data`
   - Mount path: `/opt/render/project/src/pocketbase/pb_data`
   - Size: 1 GB is plenty for this database.
   `deploy/start.sh` uses the relative `pocketbase/pb_data` under the repo root,
   which is that same path. Once `data.db` exists on the disk, start.sh skips
   restore, so data survives restarts and redeploys.
3. **Keep the restore env vars** (`BACKUP_REPO`, `BACKUP_READ_TOKEN`,
   `BACKUP_PASSPHRASE`) on Render — they are still used if the disk is ever
   replaced. Remove `BACKUP_RELEASE_TAG` after recovery. Confirm the Start
   Command is `bash deploy/start.sh`.
4. **Make backups actually hourly.** GitHub's `schedule` cron is best-effort
   and has been observed running only ~3 times/day. Trigger the workflow from an
   external scheduler (cron-job.org, every hour) with:
   `POST https://api.github.com/repos/<owner>/<repo>/actions/workflows/backup.yml/dispatches`
   headers `Authorization: Bearer <token>` and
   `Accept: application/vnd.github+json`, body `{"ref":"main"}`. The token is a
   fine-grained token for the **app** repo with **Actions: Read and write**.
   The backup workflow itself still verifies the backup and refuses empty DBs.
5. **Keep an off-site copy you control**: the private backup repo is off-site,
   but store `BACKUP_PASSPHRASE` in a password manager (and an offline copy);
   without it the backups cannot be decrypted.
6. **Test restores** with `scripts/restore-test.sh` before relying on them and
   after any credential change. The script now fails if the backup has 0 users.
7. **Monitoring**: keep UptimeRobot (or cron-job.org) watching
   `https://<backend>/api/health` with alerts; GitHub notifies on failed
   scheduled workflows. Free-tier spin-down no longer applies after upgrade.

## 10. What you must do by hand (checklist)

- [ ] Create the private backup repo.
- [ ] Create the two fine-grained tokens (write / read) scoped to it.
- [ ] Generate and store the passphrase (password manager).
- [ ] Create the PocketBase backup superuser after first deploy.
- [ ] Set the 5 required env vars on the Render PocketBase service
      (`BACKUP_RELEASE_TAG` is optional, recovery only).
- [ ] Set the 6 repository secrets for GitHub Actions.
- [ ] Set `VITE_POCKETBASE_URL` on Cloudflare Pages / Netlify and deploy.
- [ ] Add the UptimeRobot monitor (or cron-job.org equivalent).
- [ ] Run one manual backup, then `scripts/restore-test.sh`, then the live
      restore test (§8B).

## Known limitations

- **RPO ≈ 1 hour** (hourly backups). RPO = how much data you can lose.
- The fresh-start superuser password appears in the container's process list
  for a moment (`pocketbase superuser upsert` takes it as an argument;
  PocketBase offers no env/stdin mode). It is not logged or stored anywhere
  else; the backup superuser used by the workflow is **not** passed this way.
- Render free tier has no persistent disk, so every restart re-runs the
  restore. With a paid disk mounted at `pocketbase/pb_data` you would keep the
  live database and the restore path becomes a pure disaster-recovery fallback.