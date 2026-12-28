# Deploy BudgetBuddy to Render (Free Tier)

> **Important limits on Render free tier (demo-only)**
> - Do not use the free plan as your only copy of real financial data. It is suitable for demos and trials only.
> - Your service "spins down" after ~15 minutes of inactivity. The first visitor waits a few seconds while it wakes up; set up keep-alive to avoid this.
> - The disk is **ephemeral**: if the service restarts or redeploys, the PocketBase SQLite database is reset. Attach a paid persistent disk mounted at `./pocketbase/pb_data` (or move to a persistent host) before relying on it, and back up to storage outside Render.
>
> ## Backup steps (required before you rely on it)
> 1. Open **Backup** in the app, click **Export Backup**, and save the JSON file somewhere outside Render (cloud drive, password manager attachment, or another machine).
> 2. Repeat after every meaningful change and before every deploy. The export is your only portable copy when the free disk is wiped.
> 3. To restore, open **Backup** and import that JSON file. The server replaces all of your rows in one transaction and downloads a pre-import snapshot first. If the import fails, existing data is left untouched.
> 4. Keep the downloaded `budgetbuddy-pre-import-*.json` snapshot until you have checked the imported data.
> 5. For the PocketBase service, `/api/health` is the health check path used by Render and by the keep-alive ping.
> 6. On a paid plan, attach a persistent disk mounted at `./pocketbase/pb_data` to keep SQLite across deploys; even then, keep exporting backups off Render.

---

## Part 1 — Push your code to GitHub

1. Create a GitHub repository (for example `budgetbuddy`).
2. Push this project to it. `pb_data/`, `.env`, `dist/`, `node_modules/` and test output are gitignored.

---

## Part 2 — Deploy with the Render Blueprint (recommended)

1. In the Render Dashboard, choose **New → Blueprint** and connect your repository.
2. Render reads `deploy/render.yaml` and creates:
   - `budgetbuddy-pb` — native Node web service on the free plan (demo-only; no persistent disk). Its build downloads PocketBase **v0.40.6** into `pocketbase/`; its start command runs that binary with `--dir ./pocketbase/pb_data --migrationsDir ./pocketbase/pb_migrations --hooksDir ./pocketbase/pb_hooks`, so the committed schema, owner-only rules and security hooks load automatically. Its health check is `/api/health`.
   - `budgetbuddy` — static site built with `npm install && npm run build` and published from `./dist`, with a rewrite from `/*` to `/index.html` for client-side routes.
3. When Render asks for `VITE_POCKETBASE_URL`, enter your PocketBase URL (for example `https://budgetbuddy-pb.onrender.com`, no trailing slash). If PocketBase has not been created yet, deploy it first, copy its URL, then set the variable and redeploy the static site.
4. After the first deploy, open `https://budgetbuddy-pb.onrender.com/_/` and create the first superuser.
5. Create app users through the PocketBase admin UI or the app's Sign up page. In PocketBase, set `role` to `admin` for the app administrator and use `isActive` to enable/disable accounts. Role and active status are superuser-managed; the in-app Admin page can only list users and request password resets.

---

## Manual setup (without the Blueprint)

**PocketBase web service**
- Runtime: Node (free plan)
- Build command:
  ```bash
  mkdir -p pocketbase && cd pocketbase &&
  curl -fL https://github.com/pocketbase/pocketbase/releases/download/v0.40.6/pocketbase_0.40.6_linux_amd64.zip -o pb.zip &&
  echo "0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f  pb.zip" | sha256sum -c - &&
  unzip -o pb.zip && chmod +x pocketbase
  ```
- Start command:
  ```bash
  bash deploy/start.sh
  ```
  The script restores the newest encrypted GitHub backup when the ephemeral
  disk has no database, bootstraps a superuser from env on a fresh start, and
  then serves PocketBase with `--dir ./pocketbase/pb_data --migrationsDir
  ./pocketbase/pb_migrations --hooksDir ./pocketbase/pb_hooks`. Set its
  optional env vars (`BACKUP_REPO`, `BACKUP_READ_TOKEN`, `BACKUP_PASSPHRASE`,
  `PB_SUPERUSER_EMAIL`, `PB_SUPERUSER_PASSWORD`) in the dashboard — see
  `deploy/README-deploy.md`.

**Frontend static site**
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variable: `VITE_POCKETBASE_URL=https://<your-pocketbase-service>.onrender.com`
- Rewrite rule: `/*` → `/index.html` (otherwise refreshing `/dashboard` returns 404).

---

## Local production preview

```bash
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

For dev, use `npm run dev` and point `VITE_POCKETBASE_URL` at your local PocketBase (`http://127.0.0.1:8090`).

---

## After deploy — security checks

The migrations and hooks should enforce these on the deployed PocketBase:

1. **Owner-only data:** an app admin (`role = admin`, not a PocketBase superuser) cannot list, update or delete another user's transactions/categories/budgets/goals/bills.
2. **Deactivated accounts:** disabling `isActive` in PocketBase immediately rejects the user's existing token on API calls and blocks new logins with `403`.

If either fails, check that the build downloaded v0.40.6 and that the start command's `--migrationsDir` and `--hooksDir` point at the committed `pocketbase/` folders.

---

## Keep Render awake (free tier)

See `deploy/keep-alive.md` for cron-job.org, UptimeRobot or GitHub Actions pings every 14 minutes.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Build fails: `pocketbase` not found | Confirm the build command downloads and unzips v0.40.6 into `pocketbase/`. |
| Admin UI has no `role`/`currency`/`isActive` on users | Check the start command runs the committed migrations (`1797528240_init.js` adds these fields). |
| Site says "spun down" | Normal on Render free; visit the URL to wake it or set up keep-alive. |
| Data disappears after redeploy | Free disk is ephemeral. `deploy/start.sh` auto-restores the newest GitHub backup when `BACKUP_REPO`/`BACKUP_READ_TOKEN`/`BACKUP_PASSPHRASE` are set; otherwise restore from the app's JSON backup or attach a paid disk. See `deploy/README-deploy.md`. |
| Refreshing a page returns 404 | Add the `/*` → `/index.html` rewrite to the static site. |
| Frontend can't connect to PocketBase | Check `VITE_POCKETBASE_URL` matches the PocketBase URL exactly (no trailing slash). |
