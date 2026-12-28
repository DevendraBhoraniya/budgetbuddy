# BudgetBuddy

Personal income & expense tracker with balance analysis, charts, budgets, savings goals, and multi-user admin management. Built as a PWA so it runs in any browser and installs like a native app on desktop and mobile. Works offline and syncs automatically when back online.

**Stack:** React 18 + Vite + TypeScript + Tailwind CSS · PocketBase (self-hosted on Render free tier) · TanStack Query · Recharts · lucide-react · react-hook-form + zod · VitePWA

**Users:** sized for small personal deployments (~20 users max is a practical guideline, not a hard limit). One admin manages all accounts. Each user's financial data is hidden from other users and from the app's admin role; the server operator can still technically access the database and backups — see `docs/compliance-audit.md`.

---

## Features

### Core tracking
- Log income and expense transactions with amount, category, note, date, and payment method (Cash, UPI, Bank, Card).
- Quick-add income and expense transactions.
- Custom categories with colors.
- Edit, delete, and undo transactions (soft delete — a `deletedAt` timestamp).
- Free-text search (amount, category, note) plus an income/expense filter.
- View running balance = income − expense.

### Dashboard & analytics
- Monthly financial dashboard (balance, income, expense, savings rate).
- Daily and monthly spending charts (line / bar).
- Income vs expense comparison.
- Savings rate calculation.
- Analytics page with per-category breakdowns.

### Budgets & goals
- Monthly budgets with total limits.
- Savings goals with target amount and target date.
- Bill reminders with due dates and optional monthly recurrence.

### Recurring transactions
- Set up recurring income and expenses (daily, weekly, monthly, yearly).
- Automatic generation of recurring instances on login/app start; a unique index on `(parentTransactionId, date)` prevents duplicates.

### Data & export
- Export transactions to CSV (real CSV via `XLSX.utils.sheet_to_csv`) or Excel (`.xlsx`).
- Offline transaction support with an IndexedDB outbox and automatic synchronization when back online.
- Data backup and restore (full app data).

### UI / UX
- Profile management (name, e-mail) and preferred currency in Settings.
- **Unified currency:** Set your preferred currency in Settings once — the whole app (dashboard, transactions, charts, balance) converts and displays all amounts in that currency using live exchange rates.
- Per-transaction currency: record each transaction in its original currency (USD, INR, EUR, GBP).
- Responsive design, installable as PWA.

### Multi-user admin
- Admin can page through all users (20 per page) and reset user passwords.
- Row-level security: users see only their own data; admins cannot see or change transaction details (data privacy).
- Deactivated accounts cannot sign in.

### Currency
- **Default currency: INR (Indian Rupee)** — all amounts display in ₹ by default.
- Live exchange rates via Frankfurter API (free, no API key required), fetched from one shared EUR-based rate table.
- Unified currency context: change your preferred currency in Settings and the entire app (dashboard, transactions, charts, balance) converts and displays all amounts in that currency.
- Rates are cached for 24 hours; stale rates are used when offline, and the UI shows "Rates unavailable" when no rate can be obtained.

### Technical
- TypeScript throughout (strict).
- Form validation with zod.
- PocketBase auth (sign up / login / logout) with server-side role and `isActive` guards.
- Keep-alive compatible for Render free tier.
- Offline-first with an IndexedDB outbox + auto-sync.

---

## Tech stack

| Layer | Tool | Purpose |
|-------|------|---------|
| Framework | React 18 + Vite | UI build tool and dev server |
| Language | TypeScript | Type safety |
| Styling | Tailwind CSS | Utility-first CSS, design tokens as CSS variables in `src/index.css` |
| Server state | TanStack Query | Caching, invalidation, optimistic updates |
| Charts | Recharts | Line, bar, pie charts |
| Icons | lucide-react | Icon components (re-exported from `src/components/ui/icon.tsx`) |
| Forms | react-hook-form + zod | Form state and validation |
| Backend / DB / Auth | PocketBase | SQLite, auth, real-time, admin UI |
| Hosting | Render free tier | Web service (spins down without keep-alive) |
| Keep-alive | cron-job.org / UptimeRobot | Ping every 14 min to prevent spin-down |
| PWA | vite-plugin-pwa | Installable app, offline shell (Workbox service worker) |

---

## Folder structure

```
budgetbuddy/
├── README.md                 # this file
├── AGENTS.md                 # strict coding rules for contributors / AI
├── index.html                # entry HTML
├── .env.example              # copy to .env (never commit real keys)
├── .gitignore                # git ignore rules
├── package.json              # dependencies and scripts
├── tsconfig.json             # TypeScript config
├── tsconfig.node.json        # TypeScript config for Vite
├── vite.config.ts            # Vite + PWA plugin config
├── tailwind.config.js        # Tailwind config
├── postcss.config.js         # PostCSS config
├── playwright.config.ts      # Playwright (E2E) config
├── tests/                    # Playwright specs
│   ├── fixtures.ts           # worker-scoped E2E account fixture
│   ├── configured-account.spec.ts
│   └── pages.spec.ts
├── scripts/
│   └── pb-diagnose.mjs       # PocketBase API smoke test
├── deploy/
│   ├── README-deploy.md      # full no-credit-card deployment guide (start here)
│   ├── render.yaml           # Render service blueprint
│   ├── render.md             # Render deployment steps
│   ├── start.sh              # PocketBase start command: restore + superuser + serve
│   └── keep-alive.md         # keep-alive ping setup instructions
├── pocketbase/
│   ├── pocketbase.exe        # PocketBase 0.40 binary
│   ├── pb_data/              # SQLite DB + uploads (gitignored, back this up)
│   ├── pb_migrations/        # PocketBase JS migrations (committed)
│   └── pb_hooks/             # custom hooks (role/isActive guard, default categories)
├── public/
│   ├── manifest.webmanifest  # PWA manifest (single source of truth)
│   └── icons/                # PWA icons
└── src/
    ├── main.tsx              # app entry point
    ├── App.tsx               # root component + routes + providers
    ├── index.css             # global Tailwind styles + design tokens
    ├── lib/
    │   ├── pocketbase.ts     # PocketBase client instance
    │   ├── query.ts          # TanStack Query client
    │   ├── db.ts             # IndexedDB outbox + sync log
    │   ├── currency.ts       # EUR-based exchange rates + conversion
    │   └── utils.ts          # class-name helper
    ├── hooks/                # one hook per collection: useAuth, useTransactions, …
    ├── types/index.ts        # shared TypeScript types
    ├── constants/index.ts    # app-wide constants (currencies, categories, cache names)
    ├── contexts/             # Auth, Currency and Navigation providers
    ├── services/             # thin PocketBase wrappers, one file per collection
    ├── utils/                # pure helpers (formatters, dates, validation, downloads)
    ├── components/
    │   ├── ui/               # base components (button, card, dialog, table, …)
    │   ├── forms/            # transaction, category, budget and bill forms
    │   ├── lists/            # table/row/card renderers
    │   ├── layout/           # app shell, sidebar, top bar, sync status
    │   ├── charts/           # chart panel
    │   ├── data-display/     # stat card, empty state
    │   └── overlays/         # toast provider
    └── pages/                # route-level components (Login, Dashboard, …)
```

### Directory purposes

| Directory | Purpose |
|-----------|---------|
| `src/lib/` | Singleton clients and low-level integrations (PocketBase, query client, IndexedDB, rates). |
| `src/hooks/` | Custom React hooks that encapsulate stateful logic (auth, transactions, budgets, …). |
| `src/types/` | Shared TypeScript interfaces and types. |
| `src/constants/` | Values that never change (categories, payment methods, currencies, cache names). |
| `src/contexts/` | React context providers (auth session, global currency state, navigation). |
| `src/services/` | Thin API wrapper functions. Each service talks to one PocketBase collection. |
| `src/utils/` | Pure helper functions (formatting, dates, validation, downloads, user mapping). |
| `src/components/` | Reusable UI pieces. `ui/` holds primitive base components. |
| `src/pages/` | Route-level components. Each page owns its layout and data fetching. |
| `deploy/` | Deployment and infrastructure documentation + Render blueprint. |
| `pocketbase/` | PocketBase runtime files. Migrations and hooks are committed; `pb_data/` is not. |

---

## Getting started

### Prerequisites
- Node.js 18 or newer
- npm (comes with Node)
- A free Render account (for deployment) — no credit card required

### Installation

```bash
# clone or open this folder
cd budgetbuddy

# install dependencies
npm install

# copy env example
cp .env.example .env
```

Edit `.env` and add your PocketBase URL:

```env
VITE_POCKETBASE_URL=https://your-pocketbase.onrender.com
```

### Run locally

```bash
npm run dev
```

Open `http://localhost:5173`.

### PocketBase setup (one time)

1. Download PocketBase 0.40 from https://pocketbase.io (the binary already lives in `pocketbase/pocketbase.exe`)
2. Run it locally: `./pocketbase/pocketbase.exe serve --http=127.0.0.1:8090`
3. Open the admin UI at `http://127.0.0.1:8090/_/` and create the admin user
4. The schema is version-controlled: the migrations in `pocketbase/pb_migrations/` create the collections (`users` - the built-in auth collection - `categories`, `transactions`, `budgets`, `savings_goals`, `bill_reminders`), the owner-only access rules and the unique index for recurring instances. They are applied automatically when PocketBase starts.
5. `pocketbase/pb_hooks/main.pb.js` keeps `role` and `isActive` under superuser control, blocks deactivated accounts from signing in or using existing tokens and seeds the default categories for every new user.

### Tests (E2E)

```bash
# .env must contain E2E_EMAIL and E2E_PASSWORD — there is no fallback
npx playwright test
```

Every Playwright worker creates its own account through the sign-up flow, so parallel workers never share data.

---

## Build & deploy

**In a hurry?** Follow the timed copy-paste checklist: **[`deploy/QUICKSTART-20MIN.md`](deploy/QUICKSTART-20MIN.md)**.

### Deployment (no credit card required)

Full guide: **[`deploy/README-deploy.md`](deploy/README-deploy.md)**. The setup:

- **Backend:** PocketBase on the Render free tier, started via `deploy/start.sh`.
- **Frontend:** the static PWA on Cloudflare Pages or Netlify free (`npm run build`, publish `dist`, set `VITE_POCKETBASE_URL`). `dist/_headers` (CSP) is generated at build time from that URL.
- **Backups:** `.github/workflows/backup.yml` encrypts the database hourly (AES-256) and stores it as release assets in a **private** GitHub repo, keeping the newest 48. On start, `deploy/start.sh` restores the newest backup automatically when the Render disk is empty.
- **Keep-alive:** UptimeRobot / cron-job.org pings `/api/health` (see `deploy/keep-alive.md`).

> **Honest note:** this free setup is for small demo use. Render's free disk is ephemeral and backups run hourly, so **up to one hour of data can be lost** on a redeploy or crash, and scheduled workflows stop after 60 days of repo inactivity. Don't use it as the only home for real financial data — for that, attach a persistent disk and back up somewhere purpose-built.

### Build for production

```bash
npm run build
```

Output goes to `dist/`. Preview locally with `npm run preview`.

### Deploy to Render (free tier)

1. Push this repo to GitHub.
2. In Render, create a new **Blueprint** and connect the repo; it reads `deploy/render.yaml` and creates the PocketBase web service (`budgetbuddy-pb`) and the static frontend site (`budgetbuddy`).
3. Set the frontend environment variable `VITE_POCKETBASE_URL` to your PocketBase service URL (for example `https://budgetbuddy-pb.onrender.com`, no trailing slash).
4. Open the PocketBase admin UI (`https://budgetbuddy-pb.onrender.com/_/`) to create the superuser; migrations and hooks load automatically.
5. See `deploy/render.md` for manual setup, local preview and post-deploy security checks.

### Keep Render awake (free tier)

Render free web services spin down after ~15 minutes of inactivity. Set up a free keep-alive ping:

- cron-job.org: ping your Render URL every 14 minutes
- UptimeRobot: free monitor with 5-minute interval
- GitHub Actions: scheduled cron workflow

See `deploy/keep-alive.md` for details.

> **Note:** Render's free tier filesystem is ephemeral and is demo-only. PocketBase `pb_data/` (SQLite) resets on redeploy. Attach a paid persistent disk at `./pocketbase/pb_data` or move to a persistent host, and export backups from the app's Backup page to storage outside Render (see `deploy/render.md` for backup and restore steps).

---

## Architecture notes

### Separation of concerns
- **Pages** handle routing and layout only.
- **Services** handle all PocketBase API calls. Pages never call PocketBase directly.
- **Hooks** handle React state and lifecycle. They call services.
- **Components** are presentational. They receive props and emit events.
- **Utils** are pure functions with no side effects.
- **Types** are centralized so the whole app shares one data model.
- **The IndexedDB outbox** (`src/lib/db.ts`) manages the offline queue separately from UI state.
- **CurrencyContext** (`src/contexts/`) holds the global preferred currency. Changing it in Settings converts and displays all amounts app-wide using live exchange rates.

### Scaling
- The codebase is feature-based, not layer-based only. Adding a new feature means adding files under `src/pages`, `src/components`, and `src/services` without touching unrelated code.
- PocketBase collections are version-controlled as JS migrations in `pocketbase/pb_migrations/`, so schema changes are reviewable and reproducible.
- With ≤20 users, SQLite + PocketBase is more than enough. The service layer abstracts the data source, so moving to Postgres later requires changes only in `src/services/`, not in pages or components.

### Maintenance
- Every function follows the rules in `AGENTS.md` (DRY, single responsibility, brevity, readability).
- No barrel exports (`index.ts` re-exporting everything) unless they reduce import noise; explicit imports are preferred.
- Error handling lives at the service boundary; UI components display errors, they don't swallow them.

---

## Contributing

Read `AGENTS.md` before writing code. It is the project rulebook and applies to humans and AI agents alike.

1. Fork the repo
2. Create a feature branch
3. Make changes following `AGENTS.md`
4. Run `npm run build` to verify no TypeScript errors and `npx playwright test` for the E2E suite
5. Open a pull request

---

## License

MIT