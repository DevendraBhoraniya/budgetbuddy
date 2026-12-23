# BudgetBuddy — Plan & Analysis (Self-Hosted, Open Source, Always-Free)

## 1. Idea analysis

**What it does**
- Log what you spend (expense) and what you earn (income), with payment method (Cash, UPI, Bank, Card) and custom categories.
- See your balance = income − expense, plus savings rate and monthly comparisons.
- View graphs: daily/monthly spending, income vs expense comparison, category breakdown, expense calendar.
- Max ~20 users; one admin manages all users together (activation, deactivation, password resets). Every user's financial data stays completely private.
- Works in a browser AND installs as an app (PWA: "Add to Home Screen" / desktop install).
- Hosted completely free: database + hosting + logs, always active, open source, no vendor lock-in.
- Offline-first: transactions save locally and sync automatically when back online.
- Export data to CSV/Excel. Back up and restore your data. Customizable currency, profile management.
- **Currency conversion:** Live exchange rates via Frankfurter API (free, no API key). Users can set a preferred currency; transactions can be recorded in any currency and converted for display.

**Feature list (categorized)**

| Category | Features |
|----------|----------|
| Core tracking | Log income/expense with amount, category, note, date, payment method, currency. Quick-add transactions. Edit, delete, and undo transactions. Custom categories. |
| Dashboard & analytics | Monthly financial dashboard. Daily and monthly spending charts. Income vs expense comparison. Savings rate calculation. Previous-month comparisons. Expense calendar view. |
| Budgets & goals | Monthly budgets with total and category-wise spending limits. Budget alerts when approaching or exceeding limits. Savings goals with target amount and target date. Bill reminders with due dates and optional monthly recurrence. |
| Recurring transactions | Set up recurring income and expenses (daily, weekly, monthly, yearly). Automatic generation of recurring instances. |
| Data & export | Export transactions to CSV or Excel. Offline transaction support with automatic synchronization when back online. Data backup and restore. |
| UI / UX | Profile management. Customizable currency. Responsive design, installable as PWA. |
| Admin | Manage up to 20 users: list, activate/deactivate, password resets. View aggregate stats without seeing individual transaction details (data privacy). |
| Currency | Live exchange rates (Frankfurter API, free, no key). User preferred currency. Per-transaction currency. Auto-conversion for display. |

**Strengths**
- Tiny user base (20) → any free tier is more than enough; no scaling concerns.
- PWA means one codebase = web + "app" (no separate iOS/Android build, no app-store fees).
- PocketBase is a single ~20 MB binary with SQLite, built-in admin UI, auth, real-time, logs. One file to run, one file to back up, one file to update.
- Render free tier + keep-alive ping = free hosting with no credit card.
- Offline support means the app works even when Render spins down.
- Frankfurter API is free, no API key, no registration required.
- Binance design system (getdesign.md): deep near-black canvas (#0b0e11), Binance Yellow (#FCD535) primary accent, BinanceNova/BinancePlex type stack, trading green/red semantics. Saved as DESIGN.md and exported to tailwind.config.js.

**Risks / scope cuts (deliberate)**
- No native mobile app, no app-store publishing, no payment gateway, no multi-currency conversion engine (currency is display-only conversion using live rates), no file attachments, no bank sync/import.
- Render free tier web services spin down after ~15 minutes of inactivity. Keep-alive ping every 14 minutes prevents most of this; offline mode covers the rest.
- Render free tier has an ephemeral filesystem: PocketBase SQLite data may reset on redeploy. Back up `pb_data/` regularly.
- 20 users is the hard design cap; schema and admin UI assume ≤ 20 profiles.
- Offline sync uses `localStorage` + a pending-queue; conflicts are resolved by "last write wins" per transaction ID.
- Currency rates depend on external API availability; app falls back to cached rates if API is unreachable.

## 2. Zero-cost stack (open source, self-hosted)

| Layer | Choice | Why | Cost |
|-------|--------|-----|------|
| Framework | React 18 + Vite + TypeScript | Fast, standard, easy to update | Free |
| Styling | Tailwind CSS | Utility-first | Free |
| Charts | Recharts | Daily/monthly line charts, pie, bar, calendar-ready | Free |
| Icons | lucide-react | Clean icon set | Free |
| PWA / installable | @vite-pwa/vite-plugin | Add to Home Screen + desktop install, offline shell | Free |
| Forms / validation | react-hook-form + zod | Standard | Free |
| State / offline | React context + localStorage queue | Offline-first transaction queue with auto-sync | Free |
| Date handling | date-fns | Lightweight date math for monthly views, calendar, recurring | Free |
| Export | csv-native or sheetjs (lightweight) | CSV/Excel export | Free |
| Currency rates | Frankfurter API (frankfurter.app) | Free, no API key, live EUR-based rates | Free |
| Backend / DB / Auth | **PocketBase** (open source, MIT) | Single binary, SQLite, built-in admin UI, auth, real-time, logs | Free (self-hosted) |
| Hosting (free, no credit card) | **Render free tier** web service + keep-alive ping | Spins down after ~15 min inactivity; keep-alive ping every 14 min keeps it mostly active | Free |
| Public HTTPS / tunnel | **Cloudflare Tunnel** (free) | Public URL + HTTPS, no open firewall ports | Free |
| Logs | PocketBase built-in logs + `app_logs` collection | Queryable in admin UI, no extra service | Free |
| Deployment | Git push to GitHub → Render auto-deploy | Simple, effortless updates | Free |

## 3. Data schema (PocketBase collections)

Create these in the PocketBase admin UI (or via `pb_migrations` JS files):

**users** (built-in PocketBase auth collection)
- email, password, etc. (handled by PocketBase)

**profiles**
- user → relation to users
- full_name text
- role select [user, admin], default user
- is_active bool, default true
- currency select [USD, INR, EUR, GBP, ...], default USD
- avatar file (optional)
- created_at timestamptz default now()

**categories**
- user → relation to users
- name text
- type select [income, expense]
- color text (hex)
- is_custom bool, default true
- created_at timestamptz default now()

**transactions**
- user → relation to users
- type select [income, expense]
- amount number
- currency text (default user's preferred)
- category → relation to categories
- payment_method select [cash, upi, bank, card]
- note text
- date date
- is_recurring bool, default false
- recurrence_pattern select [none, daily, weekly, monthly, yearly]
- recurrence_end_date date (optional)
- parent_transaction → relation to transactions (self, for recurring instances)
- exchange_rate number (rate at time of entry, relative to user's preferred currency)
- converted_amount number (amount in user's preferred currency)
- created_at timestamptz default now()
- updated_at timestamptz default now()
- deleted_at timestamptz (soft delete for undo)

**transaction_queue** (offline pending sync)
- user → relation to users
- payload json
- action select [create, update, delete]
- created_at timestamptz default now()

**budgets**
- user → relation to users
- month date (first day of month)
- total_limit number
- category → relation to categories (optional; if null, applies to all)
- category_limit number (optional)
- alert_threshold number (default 0.8, e.g. 80%)
- created_at timestamptz default now()

**savings_goals**
- user → relation to users
- name text
- target_amount number
- current_amount number, default 0
- target_date date
- created_at timestamptz default now()

**bill_reminders**
- user → relation to users
- name text
- amount number
- due_date date
- is_paid bool, default false
- repeat_monthly bool, default false
- created_at timestamptz default now()

**app_logs**
- user → relation to users (optional)
- level select [info, warn, error]
- message text
- meta json
- created_at timestamptz default now()

**Collection rules (PocketBase)**
- users can read/write their own `profiles`, `categories`, `transactions`, `transaction_queue`, `budgets`, `savings_goals`, `bill_reminders`.
- admin (role = admin) can read/write profiles and user management, but NOT individual transaction details (data privacy enforced at app layer).
- Balance = `SUM(amount WHERE type='income') − SUM(amount WHERE type='expense')` per user, per month if filtered.
- Soft-delete: `deleted_at` set instead of hard delete; undo restores it.

## 4. Build plan (phases)

| Phase | Goal | Deliverable | Status |
|-------|------|-------------|--------|
| 1 | Scaffold | Vite + TS + Tailwind + PocketBase client + env vars; `npm run dev` works | ✅ Done |
| 2 | PocketBase setup | Install PocketBase binary, create all collections (Section 3), seed one admin user | ⏳ Pending |
| 3 | Auth | Sign up / login / logout via PocketBase JS SDK; protected routes; profile management page | ✅ Done (mock) |
| 4 | Core transactions | Quick-add income/expense with currency, custom categories, payment method, edit/delete/undo, search & filters | ✅ Done |
| 5 | Currency conversion | Live rates via Frankfurter API, user preferred currency, per-transaction currency, auto-conversion | ✅ Done |
| 6 | Categories | Custom category CRUD with colors, type (income/expense) | ✅ Done |
| 7 | Budgets | Monthly budgets with total limit, category limits | ✅ Done |
| 8 | Savings Goals | Savings goals with target amount, current amount, progress bar | ✅ Done |
| 9 | Bill Reminders | Bill reminders with due date, amount, paid status, monthly repeat | ✅ Done |
| 10 | CSV/Excel Export | Export transactions to CSV or Excel via SheetJS | ✅ Done |
| 11 | Data Backup & Restore | Backup and restore all app data as JSON | ✅ Done |
| 12 | Recurring Transactions | Recurring income/expense templates with auto-instance generation | ✅ Done |
| 13 | Dark Mode | ~~Dark mode toggle, Tailwind `dark:` variant~~ | ❌ **Cut from v1** (decided: not needed) |
| 14 | Admin Panel | Manage up to 20 users: activate/deactivate, password resets, aggregate stats only | ✅ Accepted for v1 as-is (friends/family use: user list, aggregates, password reset) |
| 15 | Deploy | Render free tier web service (PocketBase binary) + keep-alive ping every 14 min; verify logs | ⏳ Pending |

**Estimated effort:** ~4–5 weekends for one developer (≤20 users keeps it small; offline sync + recurring + currency adds complexity).

## 5. File layout (this repo)

```
budgetbuddy/
├── PROJECT_PLAN.md          # this file
├── README.md                # setup + update instructions (one page)
├── AGENTS.md                # strict coding rules for contributors / AI
├── .env.example             # copy to .env.local (PocketBase URL, never commit secrets)
├── .gitignore
├── package.json
├── vite.config.ts           # + PWA plugin
├── tailwind.config.js       # dark mode config
├── postcss.config.js
├── tsconfig.json
├── index.html
├── deploy/
│   ├── render.md            # step-by-step: Render free web service, PocketBinary start command, keep-alive ping setup, env vars
│   ├── keep-alive.md        # free keep-alive options (cron-job.org, UptimeRobot, GitHub Actions cron)
│   └── render.yaml          # Render service blueprint (committed to git)
├── pocketbase/              # PocketBase runtime (not committed to git except migrations)
│   ├── pb_data/             # SQLite DB + uploaded files (gitignored, back up this folder)
│   ├── pb_migrations/       # PocketBase JS migration files (committed, version-controlled schema)
│   └── pb_hooks/            # custom Go/JS hooks (optional, for later features)
└── src/
    ├── main.tsx             # app entry point
    ├── App.tsx              # root component + routes + theme provider
    ├── index.css            # global Tailwind styles + dark mode variables
    ├── lib/
    │   ├── pocketbase.ts    # PocketBase client instance
    │   ├── logger.ts        # writes app_logs to PocketBase collection
    │   ├── sync.ts          # offline sync engine (localStorage queue → PocketBase)
    │   └── currency.ts      # live exchange rates via Frankfurter API
    ├── hooks/
    │   ├── useAuth.ts                  # auth state and session helpers
    │   ├── useTransactions.ts          # transaction CRUD + offline queue + currency conversion
    │   ├── useBudgets.ts               # budget calculations and alerts
    │   ├── useSavingsGoals.ts          # savings goal progress
    │   ├── useBillReminders.ts         # bill due-date checks
    │   ├── useRecurring.ts             # recurring transaction expansion
    │   ├── useTheme.ts                 # dark mode toggle
    │   └── useCurrency.ts              # currency conversion hooks
    ├── types/
    │   └── index.ts          # shared TypeScript types (all collections)
    ├── constants/
    │   └── index.ts          # app-wide constants (categories, payment methods, currencies, routes, limits)
    ├── services/
    │   ├── auth.service.ts         # auth API calls
    │   ├── transaction.service.ts  # transaction API calls
    │   ├── category.service.ts     # custom category CRUD
    │   ├── budget.service.ts       # budget CRUD + limit checks
    │   ├── savingsGoal.service.ts  # savings goal CRUD
    │   ├── billReminder.service.ts # bill reminder CRUD
    │   ├── recurring.service.ts    # recurring expansion logic
    │   ├── export.service.ts       # CSV/Excel export
    │   ├── backup.service.ts       # data backup/restore
    │   ├── currency.service.ts     # live rate fetching + conversion
    │   └── log.service.ts          # logging API calls
    ├── utils/
    │   ├── formatters.ts       # currency, date, number formatting
    │   ├── validators.ts       # reusable validation helpers (zod schemas)
    │   ├── dateHelpers.ts      # date range, month boundaries, recurring dates
    │   ├── currencyHelpers.ts  # currency symbol/format per user preference
    │   └── storage.ts          # localStorage read/write helpers for offline queue
    ├── components/
    │   ├── ui/
    │   │   ├── Button.tsx      # base button component
    │   │   ├── Input.tsx       # base input component (forwardRef)
    │   │   ├── Card.tsx        # base card layout
    │   │   ├── Badge.tsx       # status/category badges
    │   │   ├── Toggle.tsx      # dark mode / boolean toggle
    │   │   └── Select.tsx      # base select component
    │   ├── BalanceCard.tsx           # balance + savings rate (in user's currency)
    │   ├── TransactionForm.tsx       # add / edit transaction (quick-add, with currency)
    │   ├── TransactionRow.tsx        # single transaction list row
    │   ├── TransactionList.tsx       # searchable/filterable list with undo toast
    │   ├── CategoryPicker.tsx        # custom category selection
    │   ├── PaymentMethodSelector.tsx # cash / upi / bank / card
    │   ├── CurrencySelector.tsx      # currency selection for transactions
    │   ├── IncomeExpenseChart.tsx    # line chart over time
    │   ├── CategoryChart.tsx         # pie / bar chart by category
    │   ├── MonthlyChart.tsx          # daily/monthly spending bars
    │   ├── ComparisonChart.tsx       # income vs expense comparison
    │   ├── SavingsRateCard.tsx       # savings rate calculation
    │   ├── PreviousMonthCard.tsx     # previous-month comparison
    │   ├── ExpenseCalendar.tsx       # monthly calendar heatmap
    │   ├── BudgetCard.tsx            # monthly budget progress
    │   ├── BudgetAlert.tsx           # near/over limit alerts
    │   ├── SavingsGoalCard.tsx       # savings goal progress bar
    │   ├── BillReminderList.tsx      # upcoming bills
    │   ├── RecurringSetup.tsx        # recurring transaction config
    │   ├── ExportButton.tsx          # CSV/Excel export
    │   ├── BackupRestore.tsx         # data backup/restore UI
    │   ├── ThemeToggle.tsx           # dark mode switch
    │   └── ProfileSettings.tsx       # profile management
    ├── pages/
    │   ├── Login.tsx                 # sign up / login form
    │   ├── Dashboard.tsx             # monthly financial dashboard (main hub)
    │   ├── Transactions.tsx          # add / list / edit / delete / undo / search / filter
    │   ├── Categories.tsx            # custom category management
    │   ├── Budgets.tsx               # monthly budgets and limits
    │   ├── SavingsGoals.tsx          # savings goals tracker
    │   ├── Bills.tsx                 # bill reminders
    │   ├── Recurring.tsx             # recurring transactions setup
    │   ├── Export.tsx                # CSV/Excel export
    │   ├── Backup.tsx                # data backup and restore
    │   ├── Profile.tsx               # profile management + currency
    │   ├── Settings.tsx              # dark mode, currency, app preferences
    │   ├── Admin.tsx                 # manage all users (admin only)
    │   └── NotFound.tsx              # 404 page
    └── store/
        └── offlineStore.ts           # zustand/context store for offline queue state
```

## 6. Effortless updates (designed for low maintenance)

**PocketBase backend**
- To update: download the new PocketBase ZIP, replace the binary, restart the service. Data lives in `pb_data/` (SQLite file), untouched.
- Schema changes: edit/add a JS migration in `pb_migrations/` and apply via PocketBase admin UI or CLI. Committed to git, reviewable.
- Backups: copy the `pocketbase/pb_data/` folder. Restore: paste it back. Also use the app's built-in backup/restore feature.

**Frontend**
- To update: `git push` to GitHub, pull on the server, `npm install`, `npm run build`, restart the frontend service (or serve static build via Nginx/Caddy).
- Feature additions: add a new page/component under `src/pages` or `src/components`, wire a route in `App.tsx`, deploy. No backend changes needed unless you need a new PocketBase collection.

**Logs**
- View in PocketBase admin UI → Logs, or query the `app_logs` collection. No separate logging service to pay for or manage.

## 7. Free-tier limits to watch (20 users is well within all of these)

- Render free tier: 512 MB RAM, spins down after ~15 min inactivity; keep-alive ping every 14 min. 20 users is trivial.
- PocketBase: SQLite file, no hard user limit; 20 users is trivial.
- Cloudflare Tunnel: free, unlimited traffic for a single tunnel.
- PWA install: Chrome/Edge/Android/iOS (add to home screen) and desktop Chrome/Edge.
- Offline storage: `localStorage` limit ~5–10 MB per origin; fine for 20 users' pending transactions.
- Frankfurter API: free, no key, rate limits are generous for personal use (~20 users).

## 8. Immediate next step

1. Create a free Render account (no credit card). Connect your GitHub repo. Read `deploy/render.md` and `deploy/keep-alive.md`.
2. Download PocketBase (pocketbase.io), create collections per Section 3, seed one admin user.
3. Copy `.env.example` to `.env.local` with your PocketBase URL.
4. `npm install && npm run dev`.

The scaffold implements Phases 1–5 (auth, transactions, dashboard/charts, currency). All remaining phases (6–12) are planned in this document and ready to implement when you are. Phase 13 (dark mode) is cut from v1; Phase 14 (admin) is accepted as-is.
