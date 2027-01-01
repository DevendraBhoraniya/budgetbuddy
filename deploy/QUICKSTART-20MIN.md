# BudgetBuddy deploy in 20 minutes (free, no credit card)

Hands-on time: about **20 minutes**, plus 10–15 minutes of waiting for builds and cold starts. Do the steps in order — each one needs a value from the step before it.

This is a copy-paste checklist for the full setup in [`README-deploy.md`](README-deploy.md). Current free-tier limits are listed at the bottom and were checked against official docs on **2026-12-28**.

> **Demo-only setup.** Render's free disk is ephemeral and backups run hourly, so up to **1 hour of data can be lost** on a redeploy or restart. Do not make this the only home for real financial data.

## Before the clock starts

- Free accounts on GitHub, Render, Cloudflare and UptimeRobot (no card needed). Verify emails first — that wait is not in the 20 minutes.
- This repo pushed to GitHub (private or public).
- Bash with `curl`, `openssl`, `unzip`, `node` for the restore check (Git Bash or WSL on Windows).

## 1. Push the app repo (2 min)

Push the project to a GitHub repo, e.g. `https://github.com/<owner>/budgetbuddy`. Keep `deploy/start.sh`, `deploy/render.yaml` and `.github/workflows/backup.yml` in the push.

## 2. Create the private backup repo (1 min)

GitHub → **New repository** → name `budgetbuddy-backups`, **Private**, tick **Add a README file** → Create.

The README gives the repo a commit/default branch so the first release tag has something to point at. No app code goes here.

## 3. Create two fine-grained tokens and a passphrase (3 min)

GitHub → **Settings → Developer settings → Fine-grained tokens → Generate new token**. Repository access: **Only select repositories → `budgetbuddy-backups`**.

| Token | Repository permission | Used by |
|-------|-----------------------|---------|
| `BACKUP_WRITE_TOKEN` | **Contents: Read and write** | `.github/workflows/backup.yml` |
| `BACKUP_READ_TOKEN` | **Contents: Read only** | Render `deploy/start.sh`, `scripts/restore-test.sh` |

Metadata read-only is added automatically; grant nothing else. Set an expiry you will remember and put both tokens in a password manager.

Generate a passphrase (20+ characters) and save it as `BACKUP_PASSPHRASE` in the password manager. **If it is lost, the backups cannot be decrypted.**

## 4. Deploy PocketBase on Render (2 min + 3–5 min build)

1. Render Dashboard → **New → Blueprint** → connect the app repo.
2. Set **Blueprint Path** to `deploy/render.yaml` (Render looks for `render.yaml` at the repo root by default; ours lives in `deploy/`).
3. Fill the `budgetbuddy-pb` environment values:

   | Key | Value |
   |-----|-------|
   | `BACKUP_REPO` | `<owner>/budgetbuddy-backups` (not a `https://github.com/...` URL) |
   | `BACKUP_READ_TOKEN` | the read-only token (`github_pat_...`) |
   | `BACKUP_PASSPHRASE` | the passphrase from step 3 |
   | `PB_SUPERUSER_EMAIL` | your email (main PocketBase superuser, created on a fresh start) |
   | `PB_SUPERUSER_PASSWORD` | a strong password (save it) |

   Leave `VITE_POCKETBASE_URL` blank for now if Render asks. Apply the Blueprint and wait for `budgetbuddy-pb` to go live.
4. Copy the backend URL, e.g. `https://budgetbuddy-pb.onrender.com` (no trailing slash). Call it `<PB_URL>`.

Render also creates the static service `budgetbuddy` from the same blueprint. You can ignore or delete it; this guide deploys the frontend to Cloudflare Pages (recommended).

## 5. Verify PocketBase and create the backup superuser (2 min)

```bash
curl -fsS https://<your-pocketbase>.onrender.com/api/health
```

Expected: `{"message":"API is healthy.","code":200,"data":{}}`. The first request after idle can take a while — Render free spins up on demand.

Open `https://<your-pocketbase>.onrender.com/_/` and log in with `PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD`.

Create a second superuser for backups only:

- Email: `backup-bot@budgetbuddy.local`
- Password: strong, saved as `PB_BACKUP_PASSWORD`

## 6. Add GitHub Actions secrets and run the first backup (2 min + 1 min run)

App repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Value |
|--------|-------|
| `PB_URL` | `https://<your-pocketbase>.onrender.com` |
| `PB_BACKUP_EMAIL` | `backup-bot@budgetbuddy.local` |
| `PB_BACKUP_PASSWORD` | the backup superuser password |
| `BACKUP_REPO` | `<owner>/budgetbuddy-backups` |
| `BACKUP_WRITE_TOKEN` | the read/write token |
| `BACKUP_PASSPHRASE` | the passphrase from step 3 |

Then, **after you have created at least one app user** (finish §7 and sign up, or add a user in `/_/` → Users), run: app repo → **Actions → PocketBase Backup → Run workflow**. Wait for a green run. The workflow intentionally refuses to back up a database with 0 user accounts.

**Verify:** the private `budgetbuddy-backups` repo now has a release named `backup-<UTC timestamp>` with a `backup-<UTC timestamp>.zip.enc` asset.

The GitHub schedule is best-effort (observed only ~3 runs/day). For reliable hourly backups on the free plan, trigger the workflow from cron-job.org (POST `.../actions/workflows/backup.yml/dispatches`, `{"ref":"main"}`) — see `README-deploy.md` §9 step 4.

## 7. Deploy the frontend on Cloudflare Pages (2 min + 2 min build)

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the app repo.
2. Build settings: framework preset **None**, build command `npm run build`, output directory `dist`.
3. Environment variables — add for **Production and Preview**:
   - `VITE_POCKETBASE_URL` = `https://<your-pocketbase>.onrender.com` (no trailing slash; the build fails fast if it is missing)
4. **Save and deploy.** Pages falls back to `index.html` for deep links automatically, and `dist/_headers` (generated from `VITE_POCKETBASE_URL`) supplies the CSP.

**Verify:**

```bash
curl -sI https://<your-project>.pages.dev/ | grep -iE 'content-security-policy|x-frame-options'
```

You should see `X-Frame-Options: DENY` and a CSP `connect-src` containing your PocketBase URL and `https://api.frankfurter.app`.

Open `https://<your-project>.pages.dev/dashboard` directly (should load the app, not 404), sign up, log in and add a transaction. The PWA can be installed from the browser's install icon.

**Netlify alternative:** same build command/output and `VITE_POCKETBASE_URL` variable. New Netlify accounts are credit-based: free = **300 credits/month hard cap** (15 credits per production deploy, 20 credits per GB bandwidth, 2 credits per 10,000 web requests) and all projects pause when credits run out. Cloudflare Pages has no static bandwidth/request cap.

## 8. Add the keep-alive monitor (1 min)

UptimeRobot → **Add New Monitor** → type **HTTP(s)** → URL `https://<your-pocketbase>.onrender.com/api/health` → interval **5 minutes** → save.

The free plan allows 50 monitors at a 5-minute interval, which resets Render's 15-minute idle timer.

## 9. Verify restore and finish (4 min)

Run the offline restore check from the repo root (Git Bash/WSL):

```bash
BACKUP_REPO=<owner>/budgetbuddy-backups \
BACKUP_READ_TOKEN=github_pat_... \
BACKUP_PASSPHRASE='<same passphrase>' \
bash scripts/restore-test.sh
```

Expected: `[restore-test] PASS: database opens, contains users categories transactions budgets savings_goals bill_reminders and N user account(s).` A backup with 0 user accounts FAILS. If `sqlite3` is missing, the script boots PocketBase instead; on Windows set `PB_BIN=./pocketbase/pocketbase.exe`.

Optional live restore drill (only after the offline check passes): Render dashboard → `budgetbuddy-pb` → **Manual Deploy → Clear build cache & deploy**. In the deploy logs look for `[start.sh] Restored database from the newest backup in ...`, then log in and confirm your data is back (anything newer than the last hourly backup is gone).

### Verify checklist

- [ ] `GET /api/health` returns `{"message":"API is healthy.","code":200,"data":{}}`
- [ ] `/_/` login works and the `backup-bot` superuser exists
- [ ] Manual backup workflow is green; release asset exists in the private backup repo
- [ ] Cloudflare Pages build is green; direct `/dashboard` load works; CSP header includes the PocketBase origin
- [ ] Sign-up, login and adding a transaction work on the live URL
- [ ] `scripts/restore-test.sh` prints `PASS`
- [ ] UptimeRobot monitor is up
- [ ] (Optional) live restore drill shows `[start.sh] Restored database...`

## Top 5 things that go wrong

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Cloudflare/Netlify build fails: `VITE_POCKETBASE_URL is required` | Variable missing, or set only for Production | Add it for **Production and Preview**, no trailing slash, then redeploy |
| Render Blueprint says `render.yaml` not found / creates nothing | Render looks at repo root by default | Recreate the Blueprint and set **Blueprint Path** to `deploy/render.yaml` |
| Backup workflow fails 401/403 or `gh release create` fails | Token expired, wrong repo/permissions, or backup repo has no commit | Grant **Contents: Read and write** on `budgetbuddy-backups` only; make sure the repo has a README commit; update the secret and rerun |
| App loads but login/data fails | `VITE_POCKETBASE_URL` wrong, backend asleep, or built before the URL was set | Check `/api/health` in a browser; use `https://...onrender.com` with no trailing slash; rebuild the frontend; keep the UptimeRobot monitor on |
| Data missing or old after a redeploy | Render free disk is ephemeral; no backup existed yet, the newest release is empty, or restore env/token/passphrase is wrong | Check Render logs for `[start.sh] Restored...` or `ERROR` (a failed restore now fails the deploy instead of starting fresh); if the newest use-worthy release is empty, set `BACKUP_RELEASE_TAG` to the last good tag (see README §8C) |

## Honest free-tier limits (checked 2026-12-28)

- **Render free web service:** 512 MB RAM, less than 1 CPU; **spins down after 15 minutes** without inbound traffic (the next request waits for a cold start); **ephemeral disk** wiped on every deploy/restart; Render may restart it at any time. Workspace limits: **750 instance hours/month** (a keep-alive monitor keeps one service running ~720–744 h/month, so only run one always-on free web service; when hours run out all free web services suspend until next month), **5 GB outbound bandwidth/month**, and **500 build pipeline minutes/month** — overages are billed, or free services are suspended if no payment method is on file.
- **Backups:** newest **48 releases** kept (~48 hours); RPO is up to 1 hour. Backups are stored as assets in the private GitHub repo; losing `BACKUP_PASSPHRASE` makes them unrecoverable.
- **GitHub Actions:** scheduled workflows run on the default branch, minimum interval 5 minutes, and can be delayed or dropped at high load (especially at the top of the hour — this workflow uses `0 * * * *`; trigger it manually if a backup is missing). In **public** repos, scheduled workflows auto-disable after 60 days without repo activity; a push or manual run re-enables them. Standard runners are free for public repos; GitHub Free includes **$12/month** of compute for private repos (about 2,000 Linux minutes at $0.006/min).
- **Cloudflare Pages free:** unlimited sites, requests and bandwidth; **500 builds/month**, 1 concurrent build, 20-minute build timeout, **20,000 files**, **25 MiB max per file**.
- **Netlify free (accounts created since 4 Sep 2025):** **300 credits/month hard cap**; 15 credits per production deploy, 20 credits/GB bandwidth, 2 credits per 10k requests; all projects pause until the next cycle when credits run out. Public projects show a Netlify badge.
- **UptimeRobot free:** 50 monitors, **5-minute** interval.
- **PocketBase:** pinned to **v0.40.6** in `deploy/render.yaml` with a SHA-256 check; that matches the latest GitHub release as of 2026-12-28.
- **Fine-grained tokens expire.** Note the expiry date; an expired token stops backups and the auto-restore.

## More detail and sources

- Step-by-step reference: [`README-deploy.md`](README-deploy.md), [`render.md`](render.md), [`keep-alive.md`](keep-alive.md)
- Render: [Deploy for Free](https://render.com/docs/free), [Pricing](https://render.com/pricing), [Blueprint spec](https://render.com/docs/blueprint-spec)
- Cloudflare: [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [Pages product page](https://www.cloudflare.com/developer-platform/products/pages/)
- Netlify: [How credits work](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/), [Credit-based plans](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
- PocketBase: [API health](https://pocketbase.io/docs/api-health/), [API backups](https://pocketbase.io/docs/api-backups/), [Releases](https://github.com/pocketbase/pocketbase/releases)
- GitHub: [Actions limits](https://docs.github.com/en/actions/reference/limits), [Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [Personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
- UptimeRobot: [Pricing / free plan](https://uptimerobot.com/pricing/)
