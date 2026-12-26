# Keep Render Awake (Free Tier)

Render free web services spin down after ~15 minutes of inactivity. A keep-alive ping every 14 minutes prevents this.

## Option A — cron-job.org (easiest, no account needed for basic use)

1. Open https://cron-job.org/en/
2. Create a free account.
3. Click **"Create Cronjob"**.
4. Fill in:
   - **URL to call:** `https://your-pocketbase.onrender.com/api/health` (your Render URL)
   - **Title:** `budgetbuddy-keepalive`
   - **Schedule:** `Every 14 minutes`
   - **Method:** `GET`
5. Save and enable it.

## Option B — UptimeRobot

1. Open https://uptimerobot.com/
2. Create a free account.
3. Click **"Add New Monitor"**.
4. Monitor type: `HTTP(s)`
5. URL: `https://your-pocketbase.onrender.com/api/health`
6. Interval: `5 minutes`
7. Save.

## Option C — GitHub Actions

Create `.github/workflows/keep-alive.yml`:

```yaml
name: Keep Alive
on:
  schedule:
    - cron: '*/14 * * * *'  # every 14 minutes
  workflow_dispatch:

jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: PocketBase keep-alive
        run: curl https://your-pocketbase.onrender.com/api/health
```

Commit and push — GitHub will ping automatically.

> ⚠️ Keep-alive prevents spin-down, but it does **not** make Render's disk persistent. Data can still reset on redeploy.
