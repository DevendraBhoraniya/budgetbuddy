# BudgetBuddy Production Readiness Audit

**Date:** 2026-12-25  
**App:** BudgetBuddy — React 18 + Vite + TypeScript + Tailwind + PocketBase (self-hosted SQLite)  
**Load assumption:** One person or small household/friend group, ≤20 users, a few writes per day per user, no concurrent writers per user except possibly multiple browser tabs. No payments.

---

## STEP 0 — Audit Summary

| # | Finding | File(s) | Status | Action |
|---|---------|---------|--------|--------|
| A1 | Pagination: `useTransactions` non-paged `getAll()` loads ALL transactions; Dashboard loads every transaction for totals/charts. `useRecurring.getAll()` fetches every transaction just to filter recurring ones. | `src/hooks/useTransactions.ts`, `src/hooks/useRecurring.ts`, `src/services/recurring.service.ts`, `src/pages/Dashboard.tsx` | Done | Dashboard limited to 12-month date window; recurring service fetches only templates + instances in window |
| A2 | N+1: `syncService.processOutboxInternal()` loops over outbox items calling PocketBase individually per item. `backupService.importAll()` loops collections creating each record individually. `recurringService.delete()` fetches instances then deletes each one individually. | `src/services/sync.service.ts`, `src/services/backup.service.ts`, `src/services/recurring.service.ts` | Partial | All service-level PocketBase calls are wrapped in `withTimeout` using the shared 15s request timeout. Full batching deferred (PocketBase has no batch API in this plan). |
| A3 | Search debounce: `Transactions.tsx` search input calls `setSearch(e.target.value)` directly — every keystroke triggers a new TanStack Query request. No debounce, no stale-request cancellation beyond query key change. | `src/pages/Transactions.tsx` | Done | Added `useDebounce` hook with 300ms delay |
| A4 | Compression: Vite `build` has no compression plugin. Render static sites serve gzip/brotli automatically at the edge. | `vite.config.ts`, `deploy/render.yaml` | Done | Documented: Render serves compressed assets; no Vite plugin needed |
| A5 | Images: PocketBase avatar uploads via `avatarUrl()` — no `loading="lazy"`, no explicit width/height. No other user-facing images (no receipts, product images). | `src/utils/user.ts`, `src/components/layout/top-bar.tsx`, `src/components/layout/sidebar.tsx` | Done | Added `loading="lazy"` + explicit width/height on avatar images |
| A6 | Layout shift: Skeleton components exist and are used on Dashboard, Transactions, Budgets, SavingsGoals, Bills, Categories, Recurring, Export. Cards and charts have skeletons. | `src/components/data-display/skeleton.tsx`, all pages | Done | No action needed |
| B1 | Secrets: `.env.example` exposes `PB_ADMIN_EMAIL`/`PB_ADMIN_PASSWORD` (local-only admin setup, not browser). `VITE_POCKETBASE_URL` is the only frontend-exposed value. No secrets in built bundle. | `.env.example`, `vite.config.ts`, `src/lib/pocketbase.ts` | Done | No action needed |
| B2 | Rate limiting: PocketBase built-in rate limiter exists but is NOT configured via migration or settings. Auth endpoints (login, password reset) have no rate limit. | `pocketbase/pb_hooks/main.pb.js`, `pocketbase/pb_migrations/` | Done | Migration `1797663400_rate_limits.js` restored and fixed for PocketBase 0.40's `rateLimits.rules` schema: enables rate limits with `*:auth` at 10 requests/60s and `/api/` at 100 requests/60s per IP (plus the default create/batch rules). |
| B3 | Auth/cookies: Token stored in PocketBase JS SDK (localStorage), not server cookies. Token never logged. Logout clears session, outbox, query client, API cache. HTTPS enforced by Render by default. | `src/services/auth.service.ts`, `src/lib/pocketbase.ts` | Done | Added security headers (CSP, X-Content-Type-Options, Referrer-Policy, frame-ancestors) via `public/_headers`; CSP allows Google Fonts (`fonts.googleapis.com` styles, `fonts.gstatic.com` fonts) and HTTPS connections for the configured PocketBase and currency API. |
| B4 | RBAC: Migration `1797534800_admin_guard.js` sets `userId = @request.auth.id \|\| @request.auth.role = 'admin'` (admin can see all data). Migration `1797663100_owner_only_data_rules.js` changes to `userId = @request.auth.id` only — admin CANNOT read other users' data. Admin page only queries `users` collection, never financial data. | `pocketbase/pb_migrations/1797663300_budget_unique_month.js`, `pocketbase/pb_migrations/1797663100_owner_only_data_rules.js`, `src/pages/Admin.tsx` | Done | Owner-only rules confirmed. Admin panel restricted to user management only. No action needed. |
| B5 | String interpolation filters: All service filters use `pb.filter()` with parameter objects. `recurring.service.ts` line 170 previously used raw template literal — already fixed in prior commit. | `src/services/*.service.ts` | Done | No action needed |
| C1 | Timeouts: `currency.ts` has `REQUEST_TIMEOUT_MS = 4000` with `AbortController` for Frankfurter. PocketBase SDK calls have NO timeout ? a hanging request can block indefinitely. | `src/lib/currency.ts`, `src/lib/pocketbase.ts`, all `src/services/*.service.ts` | Done | `src/lib/timeout.ts` exports `withTimeout()` and the shared `REQUEST_TIMEOUT_MS = 15000`; every PocketBase call in `src/services/*.service.ts` (auth, user, backup, transactions, recurring, budgets, categories, savings goals, bill reminders, soft-delete and sync) is wrapped. `tests/unit/timeout.test.ts` covers timeout rejection and a hanging service call. |
| C2 | Idempotency: Outbox uses client-generated `temp-${crypto.randomUUID()}` IDs + `idMap` mapping. On replay, PocketBase generates the real ID. If create succeeds but response is lost, retry creates a duplicate (no idempotency key, no existence check). | `src/services/sync.service.ts`, `src/lib/db.ts`, `src/services/*.service.ts` | Done | Outbox creates carry a per-item `clientId` persisted with the transaction; migration `1797663700_transaction_client_id.js` adds a unique partial index on non-empty `clientId` and retries ignore duplicate-key responses. |
| C3 | Backups: Render free tier disk is ephemeral ? `pb_data/` resets on redeploy. App has manual JSON export/import (Backup page) but NO automated backup. PocketBase built-in backup cron not configured. | `deploy/render.yaml`, `deploy/render.md`, `src/pages/Backup.tsx`, `src/services/backup.service.ts` | Done | Documented: free tier is demo-only. `deploy/render.md` now spells out required external backup steps (export JSON to storage outside Render after changes/before deploys, keep the pre-import snapshot, restore via Backup) and the paid persistent-disk path. Automated off-site backup is still the user's responsibility. |
| C4 | Rollback: Render keeps previous deploys (one-click rollback in dashboard). No real backend health check. | `deploy/render.yaml`, `deploy/render.md` | Done | `healthCheckPath: /api/health` added to the PocketBase service in `deploy/render.yaml`; unused static `public/health.html` deleted; keep-alive docs ping `/api/health`. CI now sets a placeholder `VITE_POCKETBASE_URL` for the build and runs a Playwright E2E job against a live PocketBase server. |
| C5 | Error handling: No top-level React error boundary. Individual pages have try/catch but no global fallback with reload. | `src/App.tsx`, `src/pages/*.tsx` | Done | Added `src/components/overlays/error-boundary.tsx` with error fallback + reload button; wrapped `AppContent` in `App.tsx` |
| C6 | Logging/monitoring: No structured logger wired. No `console.log` in app code (good). No web-vitals tracking. `web-vitals` package not installed. | `src/lib/` (no logger), `package.json` | Partial | Unused `src/lib/logger.ts` deleted and unused `theme.ts` exports removed (audit-3 #17). Error boundary still uses `console.error`. Web-vitals skipped (package not installed). |
| C7 | Integration tests: Unit tests exist for services. Playwright E2E exists for happy-path flows. Missing: offline create ? reconnect sync, logout with unsynced items, backup import failure rollback, paginated transaction list. | `tests/unit/*.ts`, `tests/pages.spec.ts` | Partial | Unit tests cover services with mocks; Playwright E2E runs in CI (`.github/workflows/ci.yml` `e2e` job) against a fresh PocketBase with loopback excluded from rate limits. Added `tests/offline-sync.spec.ts` (two identical offline creates sync after reconnect; logout with pending outbox cancels/discards) and wired `tests/integration/backup-import.test.mjs` (restore onto non-empty account, rollback, malformed payload) into the CI `e2e` job. Paginated transaction list still only unit-covered. |
| D1 | Responsive: Sidebar, top bar, mobile dock exist. Tables may overflow on small screens (360px). No explicit check done. | `src/components/layout/sidebar.tsx`, `src/components/layout/top-bar.tsx`, `src/components/layout/mobile-dock.tsx` | Partial | Tables use `overflow-x-auto`; sidebar/dock are responsive by design. |
| D2 | Skeleton loaders: Exist and used on Dashboard, Transactions, Budgets, SavingsGoals, Bills, Categories, Recurring, Export. | `src/components/data-display/skeleton.tsx`, all pages | Done | No action needed |
| D3 | Empty states: Exist on Transactions, Budgets, SavingsGoals, Bills, Categories, Recurring, Export, Backup. | All page components | Done | No action needed |
| D4 | Optimistic UI: `useCrud` has optimistic updates with rollback on error. No toast shown on rollback. | `src/hooks/useCrud.ts` | Done | Added `Toast.error('Update failed. Changes reverted.')` on mutation error |
| D5 | Transitions: `animate-page-in` used in `app-shell.tsx`. `index.css` respects `prefers-reduced-motion`. | `src/components/layout/app-shell.tsx`, `src/index.css` | Done | Added `animate-dialog-in`/`animate-dialog-out` keyframes and classes for modal transitions |

---

## STEP 5 — Skipped (out of scope)

| Item | Reason |
|------|--------|
| Redis or any cache server | TanStack Query cache already covers client-side caching; ≤20 users, single process |
| Job queue / workers | Single-user write volume is tiny; PocketBase hooks handle server-side atomicity |
| Horizontal scaling / load balancer | Single PocketBase process; SQLite file; ≤20 users |
| Circuit breaker | TanStack Query retry + outbox retry logic covers transient failures |
| OpenTelemetry tracing | Not needed for this scale; structured JSON logger is sufficient |
| Argon2 migration | PocketBase already hashes passwords with its own secure algorithm |
| Custom RBAC system | PocketBase collection rules + hooks handle authz; admin role separated |
| Payment idempotency keys | App has no payments |

**Signal to revisit:** If user count exceeds ~50, write volume exceeds ~50/day per user, or SQLite write latency becomes a bottleneck, reconsider PostgreSQL migration, caching layer, and job queue.

---

## Dependency Notes

- **`xlsx` 0.18.5 (stale npm release):** the npm `xlsx` package stopped at 0.18.5 and has known advisories (prototype pollution CVE-2023-30533 and ReDoS CVE-2024-22363). It is loaded on demand only for CSV/Excel export (`src/services/export.service.ts`), never on initial page load. It was intentionally not upgraded or replaced in audit-3 #17 so export behaviour stays unchanged. **Upgrade plan:** install a current SheetJS CE tarball from `https://cdn.sheetjs.com/xlsx-<version>/xlsx-<version>.tgz` (or replace Excel export with `exceljs` and write CSV natively), run the unit tests and build, then manually open exported `.xlsx` and `.csv` files in Excel/LibreOffice before deploying.

---

## Next Steps

STEP 1–5 implementation complete for the changes committed before audit-3. The rate-limit migration `1797663400_rate_limits.js` is restored and committed. The remaining audit-3 items are tracked in the findings list and fixed on branch `fix/audit-3`.

---

## Verification Checklist

- [x] `npx tsc --noEmit` passes (zero TypeScript errors)
- [x] `npm test` passes (86 tests, 18 files)
- [x] `npm run build` passes (PWA generated) when `VITE_POCKETBASE_URL` is set
- [x] `docs/production-readiness.md` documents all findings and actions
- [ ] Manual verification of Export page (PDF, Excel, CSV downloads)
- [ ] Manual verification of date range filter on Export page
- [ ] Manual verification of PocketBase admin UI access (`/_/`)
- [ ] Manual verification of backup import/restore flow
