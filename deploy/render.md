# Deploy BudgetBuddy to Render (Free Tier)

This guide walks you through creating a free Render account and running PocketBase on it. No credit card required.

> ⚠️ **Important limits on Render free tier**
> - Your service "spins down" after ~15 minutes of inactivity. The first visitor waits a few seconds while it wakes up.
> - The disk is **ephemeral**: if the service restarts or redeploys, the PocketBase SQLite database file is reset. You will lose transaction data unless you back it up. For a personal demo with ~20 users this is usually fine.

---

## Part 1 — Create a free Render account

1. Open https://render.com in your browser.
2. Click **"Get Started"** (top right).
3. Choose **"Sign up with GitHub"** — this is the easiest. Authorize Render to access your repositories.
4. You do **not** need to enter a credit card for the free tier.

---

## Part 2 — Push your code to GitHub

Render deploys from GitHub, so your code must be in a repository.

1. If you haven't already, create a new repository on GitHub called `budgetbuddy`.
2. In your project folder, run:

```bash
git init
git add .
git commit -m "chore: initial scaffold"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/budgetbuddy.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your actual GitHub username.

---

## Part 3 — Deploy PocketBase to Render

PocketBase is a single binary that we download and run on Render.

### Step 3.1 — Create the web service

1. Log in to Render Dashboard: https://dashboard.render.com
2. Click the **"+"** (New) button → choose **Web Service**.
3. Select your `budgetbuddy` GitHub repository.
4. Render will ask for settings. Use these:

| Field | Value |
|-------|-------|
| Name | `budgetbuddy-pb` |
| Environment | `Docker` *(if available on your account)* or leave as detected |
| Region | Choose the one closest to you |
| Branch | `main` |

> If Render does not show Docker as an option on the free plan, use the **"Node"** environment and follow the manual commands in Step 3.2 below.

### Step 3.2 — Build and start commands

In the Render service settings, enter these:

**Build Command:**
```bash
mkdir -p pb && cd pb && curl -L https://github.com/pocketbase/pocketbase/releases/download/v0.22.5/pocketbase_0.22.5_linux_amd64.zip -o pb.zip && unzip -o pb.zip && chmod +x pocketbase && cd ..
```

**Start Command:**
```bash
./pb/pocketbase serve --http 0.0.0.0:$PORT
```

**Environment Variables:**
Add one variable:
- Key: `PORT` | Value: `10000` (Render assigns this automatically; `$PORT` is used by Render)

Click **"Create Web Service"**.

### Step 3.3 — Wait for deployment

1. Render will show a build log. Wait until it says **"Live at https://budgetbuddy-pb.onrender.com"** (your URL may differ).
2. Copy that URL — you need it for the frontend.

---

## Part 4 — Connect your frontend to PocketBase

1. Open your project folder.
2. Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

3. Open `.env` and replace the URL with your Render PocketBase URL:

```env
VITE_POCKETBASE_URL=https://budgetbuddy-pb.onrender.com
```

4. Open `src/lib/pocketbase.ts` and uncomment the real client:

```typescript
import PocketBase from 'pocketbase';
export const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL);
```

5. Update `src/services/auth.service.ts` and `src/services/transaction.service.ts` to call PocketBase instead of localStorage (see Part 5 below).

6. Commit and push:

```bash
git add .
git commit -m "feat: connect to PocketBase on Render"
git push
```

Render will auto-deploy your frontend if you also deploy it as a separate static site, or you can keep running `npm run dev` locally and point it at the Render PocketBase URL for testing.

---

## Part 5 — Replace mock services with real PocketBase calls (when ready)

Currently the app uses `localStorage` so it works offline immediately. To use your Render database:

### `src/services/auth.service.ts`
Replace with PocketBase auth:

```typescript
import { pb } from '../lib/pocketbase';
import { User } from '../types';

export const authService = {
  login: async (email: string, password: string) => {
    const authData = await pb.collection('users').authWithPassword(email, password);
    return {
      id: authData.record.id,
      email: authData.record.email,
      fullName: authData.record.fullName,
      role: authData.record.role,
      isActive: authData.record.isActive,
    };
  },
  signup: async (email: string, password: string) => {
    await pb.collection('users').create({ email, password, role: 'user', isActive: true });
    return authService.login(email, password);
  },
  logout: () => pb.authStore.clear(),
  getCurrentUser: () => {
    const record = pb.authStore.model;
    if (!record) return null;
    return {
      id: record.id,
      email: record.email,
      fullName: record.fullName,
      role: record.role,
      isActive: record.isActive,
    };
  },
};
```

### `src/services/transaction.service.ts`
Replace with PocketBase calls:

```typescript
import { pb } from '../lib/pocketbase';
import { Transaction, TransactionInput } from '../types';

export const transactionService = {
  getAll: async (userId: string) => {
    const records = await pb.collection('transactions').getFullList({
      filter: `user_id = '${userId}'`,
      sort: '-created',
    });
    return records.map((r) => ({
      id: r.id,
      userId: r.user_id,
      type: r.type,
      amount: r.amount,
      category: r.category,
      note: r.note,
      date: r.date,
      createdAt: r.created,
    }));
  },
  create: async (userId: string, input: TransactionInput) => {
    const record = await pb.collection('transactions').create({
      user_id: userId,
      ...input,
    });
    return {
      id: record.id,
      userId: record.user_id,
      type: record.type,
      amount: record.amount,
      category: record.category,
      note: record.note,
      date: record.date,
      createdAt: record.created,
    };
  },
  update: async (id: string, updates: Partial<TransactionInput>) => {
    const record = await pb.collection('transactions').update(id, updates);
    return {
      id: record.id,
      userId: record.user_id,
      type: record.type,
      amount: record.amount,
      category: record.category,
      note: record.note,
      date: record.date,
      createdAt: record.created,
    };
  },
  delete: async (id: string) => {
    await pb.collection('transactions').delete(id);
  },
};
```

> You still need to create the `users`, `profiles`, `transactions`, and `app_logs` collections in the PocketBase admin UI (`https://your-url/_/`) and set up collection rules so users only see their own data.

---

## Part 6 — Create the admin user

1. Open your Render PocketBase URL in a browser, then go to `https://your-url/_/` (admin UI).
2. Create your first account — this becomes the superuser.
3. Create collections: `profiles`, `transactions`, `app_logs`.
4. In the `profiles` collection, add a `role` field (select: user/admin) and `is_active` (bool).
5. Create one user record for yourself and set `role = admin`.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Build fails: `pocketbase` command not found | Make sure the Build Command downloads and unzips the binary before the Start Command runs. |
| Site says "spun down" | Normal on Render free. Visit the URL once to wake it up, or set up keep-alive (see `deploy/keep-alive.md`). |
| Data disappears after redeploy | Render free disk is ephemeral. Back up your `.db` file from Render's shell before redeploying, or accept data loss for demo purposes. |
| Frontend can't connect to PocketBase | Check that `VITE_POCKETBASE_URL` in `.env` matches your Render URL exactly (no trailing slash). |
