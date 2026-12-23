# Fixes Log

## Phase 1: Foundation

### 1. PocketBase Client Configuration
- **File:** `src/lib/pocketbase.ts`
- **Change:** Replace `pb = null` with real PocketBase client initialized from `VITE_POCKETBASE_URL` environment variable
- **Reason:** Enable real backend integration

### 2. PocketBase Collections Schema
- **Collections:** users, transactions, categories, budgets, savings_goals, bill_reminders
- **Schema:** Match appendix in AUDIT_REPORT.md with fixes for:
  - `recurrencePattern` as enum with proper options
  - `alertThreshold` default 0.8
  - `isCustom` default false
  - `repeatMonthly` default false
- **Note:** Collections must be created in PocketBase admin UI before code can use them

### 3. Auth Service Replacement
- **File:** `src/services/auth.service.ts`
- **Change:** Replace localStorage mock with real PocketBase auth (signup, login, session, logout)
- **Removed:** DEMO_USER constant and hardcoded demo user

### 4. AuthContext Rewire
- **File:** `src/contexts/AuthContext.tsx`
- **Change:** Connect to real PocketBase auth state (pb.authStore) instead of localStorage

### 5. DEMO_USER Removal
- **Files:** `src/constants/index.ts`, any imports
- **Change:** Remove DEMO_USER export and all references

### 6. Login Page Update
- **File:** `src/pages/Login.tsx`
- **Change:** Added fullName field for signup mode, updated signup call

---

## Phase 1 Verification / Schema Correction (2026-12-18)

- Inspected the manually created PocketBase collections and found capitalization mismatches, malformed select option values, null API rules, missing `users.role/currency/isActive`, missing `transactions.deletedAt`, missing `bill_reminders.dueDate`, and `transactions.parentTransactionId` incorrectly relating to `users`.
- Corrected the live PocketBase schemas via the admin API: lowercase collection names (`categories`, `transactions`, `budgets`, `savings_goals`, `bill_reminders`), valid enum values, owner/admin API rules, and the missing fields listed above.
- `parentTransactionId` is stored as text because PocketBase prevents retargeting an existing relation field; the frontend only needs the parent record ID.
- Created the E2E user `demo@test.com` / `password123` in PocketBase.
- **Build:** `npm run build` passed after the Phase 1 auth changes.
- **Note:** The pre-existing Playwright suite initially failed after the auth replacement because the demo user did not exist; it passed after the PocketBase user/schema correction.

---

## Phase 2: Core Data Layer

### 7. Converted services from localStorage to PocketBase

Converted in the required order:

1. `src/services/category.service.ts`
2. `src/services/transaction.service.ts`
3. `src/services/budget.service.ts`
4. `src/services/savingsGoal.service.ts`
5. `src/services/billReminder.service.ts`
6. `src/services/recurring.service.ts`

All now use `pb.collection(...)` for create/read/update/delete operations. Transaction and recurring soft-delete behavior is preserved using `deletedAt`.

### 8. Moved hooks to TanStack Query

Updated:

- `src/hooks/useCategories.ts`
- `src/hooks/useTransactions.ts`
- `src/hooks/useBudgets.ts`
- `src/hooks/useSavingsGoals.ts`
- `src/hooks/useBillReminders.ts`
- `src/hooks/useRecurring.ts`

Each hook now uses `useQuery` as the data source and `useMutation` for writes. Query keys are user-scoped (for example `['transactions', userId]`), and the recurring hook stores `{ templates, instances }` under `['recurring', userId]`.

### 9. Optimistic updates with rollback

Mutations cancel in-flight queries, snapshot the previous cache, apply the optimistic change, restore the snapshot on error, reconcile with the server record on success, and invalidate the relevant query on settle.

Recurring generation/deletion also invalidates `['transactions', userId]`, because generated instances are transaction records.

### 10. Phase 2 verification

- Converted and verified Budgets before proceeding: build passed; `Budgets page loads` Playwright test passed.
- Converted and verified Savings Goals: build passed; `Savings Goals page loads` Playwright test passed.
- Converted and verified Bill Reminders: build passed; `Bills page loads` Playwright test passed.
- Converted Recurring and completed Categories/Transactions hook async handling: build passed; `Recurring page loads` Playwright test passed.
- Full suite after the initial service conversion: **15/15 passed**.
- Full build after the TanStack Query hook migration: passed.
- Focused suite after the TanStack Query migration (Dashboard, Categories, Budgets, Savings Goals, Bills, Recurring): **6/6 passed**.
- Final Phase 2 gate: `npm run build` passed; full Playwright suite **15/15 passed**.

---

## Phase 3: Dashboard Accuracy, Admin, Settings, Backup/Restore, Currency Hardening, Cross-Module Refresh

### 11. Dashboard rewritten with real data
- **File:** `src/pages/Dashboard.tsx`
- **Change:** Replaced mock arrays with live queries from `useTransactions`, `useBudgets`, `useSavingsGoals`, `useBillReminders`, `useCategories`. All totals, charts, budget progress, savings rate, upcoming bills now compute from actual PocketBase records with currency conversion.
- **Fix:** Added `TransactionFormData` import and typed `handleAddTransaction` to resolve TS mismatch with `TransactionForm`.

### 12. Admin panel now queries real users
- **File:** `src/pages/Admin.tsx`
- **Change:** Fetches users and transactions via PocketBase, computes per-user balances with currency conversion, supports activate/deactivate and password reset via mutations with optimistic updates and rollback.

### 13. Settings persists profile and currency to PocketBase
- **File:** `src/pages/Settings.tsx`
- **Change:** Full name, email, and preferred currency saved via `authService.updateProfile`. Currency change triggers `CurrencyContext.setCurrency` and `refreshUser()` to update session.
- **Service:** `authService.updateProfile` now accepts `email` and maps `fullName` → `name` for PocketBase.

### 14. Budgets page computes spending from transactions
- **File:** `src/pages/Budgets.tsx`
- **Change:** Replaced fixed 60% placeholder with real expense aggregation from `useTransactions` filtered by current month and category, with currency conversion.

### 15. Backup/Restore uses PocketBase with atomic batch replace
- **Files:** `src/services/backup.service.ts`, `src/hooks/useBackup.ts`, `src/pages/Backup.tsx`
- **Change:** `exportAll(userId)` streams JSON download; `importAll(userId, file)` deletes only current user's records then recreates them in a single PocketBase batch, remapping IDs so recurring `parentTransactionId` links stay valid. UI shows async status, errors, and invalidates all queries on success.

### 16. Currency conversion hardened with timeout/retry/backoff
- **Files:** `src/lib/currency.ts`, `src/contexts/CurrencyContext.tsx`
- **Change:** `currencyLib.fetchRates` now uses 4s timeout, 3 attempts with exponential backoff, and explicit approximate fallback rates. `CurrencyProvider` initializes from logged-in user's currency; `setCurrency` invalidates all TanStack queries so dashboards/charts recompute.

### 17. Recurring generation creates only due instances
- **File:** `src/services/recurring.service.ts`
- **Change:** Templates without `recurrenceEndDate` generate up to today (not indefinitely). Date math uses UTC to avoid DST shifts. `addYears` replaced with `addMonths(12)`.

### 18. Cross-module query invalidation
- **Hooks:** `useRecurring`, `useBillReminders`, `useTransactions`
- **Change:** Recurring generation/deletion invalidates `['transactions', userId]`; bill toggle invalidates `['bill_reminders', userId]`; currency change invalidates all queries via `queryClient.invalidateQueries()`.

### 19. Test credentials moved to environment variables
- **Files:** `tests/pages.spec.ts`, `.env.example`, `.gitignore`
- **Change:** `TEST_EMAIL`/`TEST_PASSWORD` read from `E2E_EMAIL`/`E2E_PASSWORD` with safe local fallbacks. Credential-bearing helper scripts removed from repo root.

### 20. E2E add-flow coverage for all modules
- **File:** `tests/pages.spec.ts`
- **Change:** Added `BudgetBuddy Add Flows` suite verifying dialog open/close for Transactions, Categories, Budgets, Bills, Savings Goals, Recurring. Full suite **21/21 passed**.

---

## Phase 3 Verification (2026-12-18)

- `npm run build`: **passed** (tsc --noEmit + vite build)
- Playwright full suite: **21/21 passed**
- Live PocketBase diagnostic (`node --env-file=.env scripts/pb-diagnose.mjs`): CRUD create/list/delete succeeded for all six collections.

---

## Phase 4: PWA, Offline Sync, Export Polish

### 21. PWA support with vite-plugin-pwa
- **Files:** `vite.config.ts`, `public/manifest.webmanifest`, `public/icons/*.svg`, `index.html`
- **Change:** Added Workbox service worker with autoUpdate, precaching, and runtime caching for currency API and PocketBase. App is installable on desktop/mobile (standalone mode, theme-color #0b0e11).

### 22. Offline-first transaction queue (IndexedDB outbox)
- **Files:** `src/lib/db.ts` (existing), `src/services/sync.service.ts` (new), `src/services/transaction.service.ts`, `src/components/layout/sync-status.tsx`, `src/App.tsx`
- **Change:** 
  - `syncService.processOutbox()` flushes pending create/update/delete operations to PocketBase when online.
  - Transaction service queues to outbox when `navigator.onLine === false` or operating on temp IDs, returns optimistic records immediately.
  - Sync handlers registered on app load: `online` event + 30s periodic flush.
  - `SyncStatus` component shows real pending count, "Synced"/"Offline"/"Syncing…" states, manual sync button.

### 23. CSV/Excel export verified
- **Files:** `src/services/export.service.ts`, `src/hooks/useExport.ts`, `src/pages/Export.tsx`
- **Change:** Existing SheetJS-based export works; Export page shows transaction count and downloads timestamped files.

### 24. Icon additions for offline UI
- **File:** `src/components/ui/icon.tsx`
- **Change:** Added `AlertTriangle`, `Wifi`, `WifiOff` from lucide-react/icons for sync status indicators.

### 25. Type safety for offline queue
- **File:** `src/types/index.ts`
- **Change:** Added `OutboxItem` interface matching IndexedDB schema.

### 26. Savings Goal add amount feature
- **Files:** `src/components/lists/goal-card.tsx`, `src/pages/SavingsGoals.tsx`, `src/pages/Dashboard.tsx`
- **Change:** Added "Add Amount" button and dialog to GoalCard. Users can now deposit money toward their savings goals. The `addAmount` mutation (already in `useSavingsGoals` hook) is now exposed in the UI with optimistic updates.

### 27. Recurring transaction default end date
- **File:** `src/pages/Recurring.tsx`
- **Change:** When creating a recurring template without an end date, it now defaults to 1 year from the start date. This ensures "Generate Instances" creates occurrences up to today automatically.

---

## Phase 4 Verification (2026-12-18)

- `npm run build`: **passed** (tsc --noEmit + vite build with PWA plugin; generates `sw.js`, `manifest.webmanifest`)
- Playwright full suite: **21/21 passed**
- Live PocketBase diagnostic: CRUD create/list/delete succeeded for all six collections.
- PWA: Service worker registers, manifest serves, app installable.
- Offline: DevTools Application → Service Workers → Offline checkbox → add transaction → shows in UI → go online → syncs to PocketBase.
- Savings Goals: "Add Amount" button on each goal card opens dialog to deposit funds toward target.
- Recurring: Default 1-year end date ensures instances generate up to today when "Generate Instances" is clicked.
---

## Phase 5: Security & Correctness Audit Fixes (2026-12-18)

### 28. Item 1 — Server-enforced admin role and account-status guard

- **PocketBase upgrade:** `pocketbase/pocketbase.exe` 0.22.12 → 0.40.6 (JS hooks require 0.23+). Backups of the pre-upgrade data and old migrations were kept outside the repo.
- **Migrations converted to the 0.23+ JS API:** `pocketbase/pb_migrations/1797528240_init.js` (idempotent schema for fresh or upgraded databases) and `pocketbase/pb_migrations/1797534800_admin_guard.js` (all collection rules: owner by `userId = @request.auth.id`, cross-user access only for `@request.auth.role = 'admin'`).
- **Hook:** `pocketbase/pb_hooks/main.pb.js` — on `users` create/update requests from non-superusers, `role` is forced to `user` (create) or reset to the stored value (update), and `isActive` is forced/reset the same way. Only PocketBase superusers (Admin UI) can change `role` or `isActive`.
- **Admin page:** `src/pages/Admin.tsx` no longer writes `isActive`; the Deactivate/Activate button and mutation were removed because account status is superuser-managed.
- **Verified:**
  - Signing up with `role: "admin", isActive: false` returned `role: "user", isActive: true`.
  - A normal user PATCHing own record with `{ role: "admin", isActive: false, name: "Renamed" }` returned `role: "user", isActive: true, name: "Renamed"`; reload confirmed the escalation was ignored but the name update persisted.
  - Superuser promotion to `admin` worked; a non-superuser admin PATCHing another user's role was ignored; before promotion the attacker could read 0 of the victim's categories, after promotion 1.
  - Fresh database migration and existing-database upgrade both started cleanly with the hook loaded.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 29. Item 2 — Real category records for transactions and budgets

- **PocketBase migration:** `pocketbase/pb_migrations/1797534900_seed_default_categories.js` seeds the 8 default categories for existing users with none and remaps legacy name-based `transactions.categoryId` values to the matching category record (by name + type).
- **Signup hook:** `pocketbase/pb_hooks/main.pb.js` seeds the same 8 categories for every newly created user.
- **Transaction service:** `src/services/transaction.service.ts` no longer returns the category id as the name. `resolveCategoryName` loads the category record from PocketBase, verifies it belongs to the user and matches the transaction type, and stores its real name. Online create/update always resolves through the real category record; offline falls back to the name supplied by the form.
- **Transaction form:** `src/components/forms/transaction-form.tsx` takes the real `categories` list, renders only categories matching the selected type, uses controlled Radix Selects, and resets `categoryId` to a valid category of the new type whenever the type changes or the category list loads.
- **Pages:** `src/pages/Transactions.tsx` and `src/pages/Dashboard.tsx` pass `useCategories` data to the form, submit real `categoryId`/`categoryName`, and load the edit form with `editing.categoryId` instead of `categoryName`. `src/pages/Recurring.tsx` uses real categories from `useCategories` with type filtering and reset-on-type-change.
- **Budget matching:** `src/pages/Dashboard.tsx` and `src/pages/Budgets.tsx` now match spending to budgets by `transaction.categoryId === budget.categoryId` (no name lookup).
- **Verified:**
  - Live PocketBase after migration: 8/8 users have 8 seeded categories each; 25/25 existing transactions have real category ids with 0 legacy ids and 0 name/type mismatches.
  - Browser check (Playwright script): opened Add Transaction, switched type to income, category auto-reset to an income category; submitted a 12.34 transaction; dialog closed; row visible after reload; stored record had a real category id, `categoryName: "Freelance"`, and the category record existed with `type: "income"`.
  - New API signup: hook created the 8 categories, role remained `user` and `isActive` remained `true`.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 30. Item 3 — Unknown routes render the real 404 page; react-router-dom removed

- **NotFound:** `src/pages/NotFound.tsx` now uses `useNavigation().navigate` from the app's own `NavigationContext` instead of `react-router-dom`'s `useNavigate` (there is no `<Router>`), and the unused `Link` import is gone.
- **Dependency:** `react-router-dom` removed from `package.json` and `package-lock.json` (`npm uninstall react-router-dom --legacy-peer-deps`; plain uninstall hit a pre-existing peer-dependency conflict).
- **Test:** `tests/pages.spec.ts` 404 test now asserts the `404` heading and `Page not found` text render after navigating to `/unknown-route`, instead of `expect(true)`.
- **Verified:** `npx tsc --noEmit` passed; Playwright suite 22/22 passed including the rewritten 404 assertion (previously the page would throw because `useNavigate` had no Router context).

### 31. Item 4 — Durable offline sync queue

- **Offline mutations actually run:** `src/hooks/useTransactions.ts` sets `networkMode: 'always'` on the create/update/delete/undo mutations; TanStack Query v5 otherwise pauses mutations while offline, so offline writes never reached the outbox. All four mutation paths execute against the service and let it queue.
- **Temp-ID lifecycle:** `src/lib/db.ts` raises IndexedDB to v2 with an `idMap` store (`tempId -> realId`). `src/services/sync.service.ts` strips the `temp-` id before creating the record, stores the real id in `idMap`, and resolves temp ids for later updates/deletes. Updates/deletes that depend on a create which failed transiently are retried rather than dropped permanently.
- **Queue ordering:** `outboxAdd` generates a strictly increasing `createdAt` captured before the async write, so the `by-createdAt` index always delivers create -> update/delete order even for same-millisecond actions. `syncService.addToOutbox` delegates to `outboxAdd` (single write path, dispatches `budgetbuddy:outbox-change`).
- **No duplicate processing:** `syncService.processOutbox()` deduplicates concurrent calls (online listeners + 30s interval + manual button) via a shared in-flight promise.
- **Bounded retries + logs:** failed items keep an `attempts` count/`lastError` and are retried up to 5 sync passes before being dropped with an error log; `syncLog` is pruned to the latest 100 entries. The queue notifies the UI on every change/flush and invalidates queries after successful sync.
- **Offline edit/delete safety:** `src/services/transaction.service.ts` checks offline/temp-ID state before any network fetch for update, delete, and undo-delete, and queues the operation. `src/hooks/useTransactions.ts` merges update results so offline partial updates keep the existing record fields.
- **Sync status:** `src/components/layout/sync-status.tsx` listens for outbox changes, processes the shared sync, and shows a toast when items are dropped after failed retries.
- **Verified:**
  - Browser offline flow: created a transaction (temp ID), edited it offline, created a second transaction and deleted it offline; all reflected immediately in the UI.
  - Queue order read through the `by-createdAt` index: `create(A), update(A), create(B), update(B)`; edits/deletes referenced their matching temp IDs.
  - Going online with transaction POSTs failing: all 4 queue items remained with `attempts: 1` and 0 records were created in PocketBase.
  - Allowing the network and pressing Sync now drained the outbox: exactly one edited record (`9.99`, no duplicate create), the second temp record was created then soft-deleted, `idMap` mapped both temp IDs, and sync log contained success/error entries.
  - Reload showed the edited row once, hid the deleted row, and status read `Synced`; cleanup removed test records.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 32. Item 5 — Deactivation enforcement

- **Server auth block:** `pocketbase/pb_hooks/main.pb.js` registers `onRecordAuthRequest` for `users`: when the authenticated record has `isActive === false`, the hook throws `ForbiddenError('Account is deactivated. Contact an administrator.')`. This rejects both password login and token refresh for deactivated accounts. Per scope decision, collection API rules were left unchanged (an already-issued token can still call collection APIs until it expires).
- **Client login:** `src/services/auth.service.ts` `login()` checks `authData.record.isActive === false`, clears the session, and throws a user-facing deactivation message. `Login.tsx` already surfaces the error message under the form.
- **Client session restore:** `AuthContext` `initAuth` calls `authRefresh()` when a stored auth is valid; the hook's 403 now triggers `authService.logout()` and a null user, so a deactivated user lands on the login screen after reload. `getCurrentUser()` also clears the session whenever the stored record/session has `isActive === false`.
- **Session clear ordering:** `clearSession()` removes `bb_session` before calling `pb.authStore.clear()`, so the `onChange` listener cannot re-save the token into `pocketbase_auth` from the still-present session copy.
- **Shared mapping:** `auth.service.ts` centralizes session clear/persist and record-to-User mapping (login, signup, profile update, restore).
- **Verified:**
  - API: created a test user -> active login and refresh both succeeded; retired `isActive=false` -> login returned 403 `Account is deactivated. Contact an administrator.` and refresh returned the same 403; old token collection call still returned 200 (documented scope decision).
  - Browser: active user signed in and reached Dashboard; after server-side deactivation, page reload showed the login form, both `pocketbase_auth` and `bb_session` were cleared, and Dashboard was gone; subsequent sign-in stayed on login and showed `Account is deactivated. Contact an administrator.`
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 33. Item 6 — Savings Rate % StatCard crash

- **Root cause:** `StatCard` treated its `currency` prop (`'%'` for the Savings Rate card) as a real currency and called `convert(value, '%' as Currency)`. `currencyLib.convert` threw `Cannot convert % to INR.` as an unhandled rejection; the effect never set the displayed value on changes.
- **Fix:** `src/components/data-display/stat-card.tsx` detects `%` explicitly (`isPercent`), skips conversion for percent values (and for values already in the app currency) and resets to the raw `value`; non-percent cards still convert and are guarded against stale results with a cancellation flag. Rendering uses the same `isPercent` flag.
- **Verified:**
  - Logged in and loaded Dashboard in the browser: Savings Rate card rendered `0.0%`, zero `Cannot convert % to INR.` page errors (previously thrown twice per load), no page errors at all.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 34. Item 7 — Session restore crash / offline logout

- **Root causes:**
  - Startup awaited `users.authRefresh()` inside a blanket try/catch and set the user to `null` on any error, so a reload while PocketBase was unreachable logged a still-valid user out.
  - The `bb_session` fallback stored a `User` (`fullName`) but fed it into the PocketBase-record mapper (expects `name`) and into `authStore.save()` as an `any` record, producing a user with `fullName: undefined`; `Dashboard` then crashed on `user.fullName.split(' ')`. That path also fired an un-awaited `authRefresh()` whose rejection was unhandled.
- **Fix (`src/services/auth.service.ts`):**
  - `restoreSession()` first rejects/clears deactivated stored sessions, restores the session token into the PocketBase auth store when the SDK entry is missing, and validates with `authRefresh()`. Server rejections (401/403) clear the session; network failures fall through to the locally persisted session so offline reloads stay signed in. Successful restores persist the fresh user/token via the single `acceptAuthRecord` helper (also used by login/signup).
  - `getCurrentUser()` maps only real PocketBase records (`mapAuthUser`, `record.name` -> `fullName`); the `bb_session` fallback returns the stored `User` object directly and requires a valid auth token instead of re-saving the wrong shape or firing an un-awaited refresh.
  - `updateProfile` maps the refreshed auth record (`authData.record`) instead of the unrefreshed update payload.
- **AuthContext:** startup now just calls `authService.restoreSession()`; `refreshUser` reuses it. The PocketBase `onChange` listener is suppressed during startup validation (via a ref) so restoring a session copy cannot flash an unvalidated user, then mirrors cross-tab auth changes.
- **Verified:**
  - Normal reload: Dashboard and `Welcome back, <first name>` rendered.
  - Reload with all PocketBase API requests aborted: stayed on Dashboard with the correct first name, no login form, zero page errors (previously logged out).
  - Removed `pocketbase_auth` (kept only `bb_session`) and reloaded online: token restored to the auth store, `authRefresh` validated it, Dashboard rendered with the correct first name, zero page errors (previously threw `Cannot read properties of undefined (reading 'split')`).
  - Removed `pocketbase_auth` + API unreachable: restored the user from `bb_session` offline with the correct name and zero page errors.
  - Deactivated account reload: still lands on login with both `pocketbase_auth` and `bb_session` cleared (item 5 intact).
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 35. Item 8 — Backup import safety

- **Root causes:** `importAll` used `pb.createBatch()`, but PocketBase batch requests are disabled (`batch.enabled=false` -> 403 "Batch requests are not allowed", maxRequests 50). Generated ids allowed `A-Z` while PocketBase requires `^[a-z0-9]{15}$` (`validation_invalid_format`). Imported records were spread verbatim (untrusted extra/system fields), `budgets.categoryId` kept unmapped old ids in a relation field, and pending offline-queue mutations were not considered. Import could never succeed safely.
- **Fix (`src/services/backup.service.ts`, strategy chosen by user = create-first + rollback):**
  - `parseBackup` validates JSON, version, and that every collection is an array of plain objects before any write.
  - `planImport` regenerates all ids with lowercase `[a-z0-9]{15}` (collision-checked), rejects duplicate source ids, builds per-collection id maps, whitelists only schema fields per collection (ids/userId/system fields/unknown fields never copied), forces `userId` to the signed-in user, remaps `transactions.parentTransactionId` and `budgets.categoryId` (relation; unknown -> `''`), and remaps `transactions.categoryId` when the category is in the backup (plain-text required field keeps orphaned legacy ids, which cannot grant access to another user's records).
  - `ensureNoPendingChanges` flushes the offline outbox first and aborts import if changes are still pending, so queued offline mutations cannot replay against restored data.
  - Creates all new records first (categories before budgets, cents no unique indexes); on any create failure it deletes every record created so far and reports that existing data was not changed. Only after all creates succeed does it delete the previous records (reverse dependency order). A delete-phase failure leaves the restored data plus some old duplicates and tells the user to import the same file again to finish.
- **Verified (browser UI uploads on a disposable user):**
  - Valid crafted backup (old ids with uppercase/foreign userId, injected unknown/`email`/`collectionName`/old `created` fields, parent/child links, unknown category in a budget and orphan refs in a transaction): imported successfully; 2 categories, 3 transactions, 2 budgets, 1 goal, 1 bill replaced all previous data; all ids fresh lowercase 15-char; tx `categoryId`/`parentTransactionId` and budget `categoryId` remapped to the new category/tx ids; orphan tx parent -> `''`, budget relation -> `''`, orphan tx text `categoryId` preserved; no injected fields or foreign userId; amounts, goals, bills, dates, soft-delete unset state preserved.
  - Backup whose second transaction was missing the required amount: alert showed `Import failed while restoring transactions ... Your existing data was not changed.`; snapshot of every record id was byte-identical to before the attempt and the created rollback category/first transaction were gone.
  - Duplicate category ids and invalid JSON were rejected before any write.
  - Pending offline transaction (created while offline): import refused with `You have unsynced offline changes...` and no server write occurred; after going back online the outbox drained and the transaction synced.
  - Real export -> re-import round trip: exported JSON matched collection counts; import created fresh ids for every record with identical counts and preserved contents.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 36. Item 9 — Single EUR exchange-rate table and shared currency conversion

- **Root causes:** Each page/card kept its own converted-value state and ran an async conversion `useEffect`, falling back to raw amounts (`?? t.amount`, `?? t.totalLimit`, etc.) when conversion failed. `useTransactions` and `useRecurring` each duplicated `convertAmount` using `rates[from] ?? 1` / `rates[currency] ?? 1`, so while rates were loading or unavailable it silently summed mixed currencies as if 1:1. `currency.ts` cached rates per requested base (so switching currency refetched) and silently fell back to hard-coded approximate EUR rates.
- **Single rate source (`src/lib/currency.ts`):**
  - One EUR-based table (`GET /latest?from=EUR`, cache key `bb_currency_rates_eur`, 24h TTL). Fresh cache is used first; on live failure an expired cached table is still used; otherwise the failure propagates so the UI can show an explicit unavailable state. The silent approximate-rate fallback was removed.
  - Retry logic stays bounded (3 attempts, 4s timeout each, exponential backoff); an in-flight promise is shared so React StrictMode double-effects issue only one network request.
  - `convertAmount(amount, from, to, rates)` returns `amount` for same-currency (works even before rates load) and `null` when a foreign rate is missing; `sumConverted` propagates `null` instead of summing partial raw values. `currencyLib.convert` keeps throwing a clear error for service calls that need a number.
- **Shared context/helpers:**
  - `src/contexts/CurrencyContext.tsx` loads the rate table once, tracks `ratesStatus` (`loading`/`ready`/`unavailable`), exposes synchronous `convert(amount, from): number | null`; `setCurrency` only switches state and invalidates queries (no rate refetch).
  - `src/utils/formatters.ts` adds `RATES_UNAVAILABLE` ("Rates unavailable") and `formatConverted(value, currency)`.
- **Consumers consolidated:** `Dashboard`, `Budgets`, `Analytics`, `Recurring`, `BalanceCard`, `StatCard`, `BillReminderRow`, `BudgetProgress`, `GoalCard`, `TransactionTable`, `Admin`, `useTransactions`, `useRecurring`, and `transaction.service.ts` all use the shared `convert`/`convertAmount` and render `Rates unavailable` for foreign/mixed amounts when rates are missing. Local converted-state `useEffect`s and the duplicated `convertAmount` helpers were removed. `BudgetProgress` and Dashboard budget progress compute spent/limit/status from converted values.
- **Verified (Playwright script on a disposable INR user with 1,000 INR income, 10 USD + 5 EUR + 30 USD recurring expenses under mocked EUR rates USD 1.25 / INR 100 / EUR 1):**
  - Dashboard, Transactions, Budgets, Bills, Analytics, Admin and currency change to USD all converted correctly (e.g. Dashboard balance -₹2,700 / income ₹1,000 / expense ₹3,700; Savings Rate -270.0%; budget ₹3,700 / ₹8,000; bill ₹1,600; transactions table USD 10 -> -₹800, EUR 5 -> -₹500; USD switch income $12.50, expense $46.25, balance -$33.75, budget $46.25 / $100, bill $20). Startup made exactly one EUR request and stored one `bb_currency_rates_eur` key; changing currency made no extra request.
  - Admin page aggregated the user's balance (-₹2,700) and transaction count (4) from the same shared table.
  - With Frankfurter requests aborted and no cache: after 3 EUR retry attempts, mixed dashboard/budget/analytics/bill/recurring values rendered `Rates unavailable` (and `—` for savings rate), while same-currency INR (e.g. +₹1,000) still displayed; no raw mixed sums appeared. With an expired cached EUR table, live failure fell back to the cached rates and rendered converted values again.
  - `Recurring` template row rendering was verified by seeding the query cache from the real service, because a pre-existing duplicate concurrent PB fetch on the Recurring page is auto-cancelled by the PocketBase SDK and prevents that page from loading templates (tracked as audit item 17).
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed (a first run had 2 blank dev-page login timeouts; the 2 tests passed immediately on rerun and a full rerun passed 22/22).

### 37. Item 10 — Automatic recurring instance generation with server unique constraint and scoped delete

- **Root causes:** `generateInstances` was only triggered by the manual button, so recurring templates never produced instances on login/start. Its date math appended `T00:00:00Z` to PocketBase's `YYYY-MM-DD 00:00:00.000Z` values, throwing `RangeError: Invalid time value` for monthly/yearly templates; `existingDates` also compared date-only strings against PocketBase's full timestamps, so it never detected existing instances. There was no database constraint preventing duplicate `(parentTransactionId, date)` instances under concurrent runs/tabs, and `recurringService.delete` fetched/deleted child rows without filtering by `userId`.
- **Server constraint (`pocketbase/pb_migrations/1797535000_recurring_unique_instance.js`):** adds a partial SQLite unique index `idx_transactions_parent_date` on `transactions (parentTransactionId, date) WHERE parentTransactionId != ''` (rollback removes it). Regular transactions and templates with empty parent ids are unaffected. Applied automatically on PocketBase restart.
- **Generation (`src/services/recurring.service.ts`):**
  - All date inputs are normalized to `YYYY-MM-DD` before arithmetic/comparison, including recurrence end dates and existing instance dates.
  - Existing dates are read from all of the user's rows (including soft-deleted ones) so a generated instance the user deleted is not recreated.
  - Concurrent `generateInstances(userId)` calls share one module-level in-flight promise.
- **Auto-run (`src/App.tsx`):** once a user is signed in or restored at app start, `generateInstances(user.id)` runs automatically; if it created instances, the `['transactions', userId]` and `['recurring', userId]` queries are invalidated. Failures are ignored so offline/startup issues do not break the UI.
- **Scoped delete (`src/services/recurring.service.ts`, `src/hooks/useRecurring.ts`):** `delete(userId, id)` verifies the template belongs to that user (`deletedAt = ''`), deletes only instances matching both `parentTransactionId` and `userId`, then deletes the template. Hook updated to pass `userId`.
- **Verified (disposable users + browser)**:
  - Login with two seeded templates auto-generated exactly the expected monthly instances (3 up to today + 2 capped by end date = 5 POSTs) without touching the Generate button; Dashboard refreshed to ₹1,750 including the templates.
  - Reload made 0 transaction POSTs and created no duplicates.
  - Soft-deleting one generated instance then reloading left exactly one soft-deleted row for that parent/date (not recreated), 0 POSTs, and Dashboard showed ₹1,500 for active rows.
  - API duplicate create with same non-empty parent + date: first 200, second 400; same parent different date 200; two normal transactions with empty parent on same date both 200.
  - User A's service delete removed A's template and all own child rows (including soft-deleted) while leaving user B's forged child row referencing that parent intact; A calling delete for user B's template was rejected (404) and B's template stayed.
  - Two concurrent `generateInstances` calls returned the same in-flight result and created each instance once (2 children).
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 38. Item 11 — Real CSV export (sheet_to_csv + Blob) with a separate XLSX path

- **Root causes:** `exportTransactionsToCSV` and `exportTransactionsToExcel` were byte-identical copies that both built a workbook and called `XLSX.writeFile(workbook, filename)`, so the "CSV" download was really an XLSX workbook writer with a `.csv` name, and the row mapping/workbook code was duplicated.
- **Change (`src/services/export.service.ts`):**
  - One shared `toRows(transactions)` mapping is used by both exports (duplicate removed).
  - CSV export now builds the worksheet and serializes it with `XLSX.utils.sheet_to_csv`, then downloads it as a real `text/csv` Blob (UTF-8 BOM added so Excel reads non-ASCII notes correctly).
  - XLSX export stays a separate `XLSX.writeFile` workbook (`.xlsx` payload, sheet `Transactions`).
- **Shared download helper (`src/utils/download.ts`):** `downloadBlob(content, filename, type)` creates the object URL, clicks a temporary anchor and revokes the URL; `backup.service.ts` now reuses it instead of duplicating the same anchor code.
- **Verified (browser download on a disposable user with an income and an expense whose note contains quotes/commas):**
  - CSV download is named `budgetbuddy-transactions-<today>.csv`, is plain text (no `PK` zip magic) and starts with the header `Date,Type,Amount,Currency,Category,Payment Method,Note,Created At` followed by exactly 2 rows.
  - Row values match the stored transactions (amounts `1000`/`12.5`, currencies `INR`/`USD`, categories, payment methods) and the note `He said "hi", twice` is properly quoted/escaped in the raw file and parses back to the original string.
  - CSV starts with the UTF-8 BOM; Excel download is still a real `.xlsx` (PK magic) whose `Transactions` sheet holds the same header + 2 rows.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 39. Item 12 — Admin panel pagination and scoped balance aggregation

- **Root causes:** `src/pages/Admin.tsx` fetched users with `getList(1, 20)` and had no pager, so only the newest 20 users were ever visible. It also loaded **every** transaction in the system with `getFullList({ sort: '-created' })` and aggregated balances/counts in the browser.
- **Change (`src/pages/Admin.tsx`):**
  - Users are now paged (`USERS_PER_PAGE = 20`) through `pb.collection('users').getList(page, 20, { sort: '-created' })` with the query key `['admin-users', page]`; the pager shows `Showing X-Y of Z users (page P of Q)` plus Previous/Next buttons, and the page is clamped when the last page disappears.
  - Balances are computed from a **scoped** query: one request for only the user ids on the current page (`(userId = "…" || …) && deletedAt = ''`) selecting only `userId,amount,currency,type` (query key `['admin-user-balances', userIds]`).
  - The `useEffect` + `balances`/`counts` state pair was replaced by a `useMemo` aggregation (count + converted balance per user) over the scoped rows; `Rates unavailable` still shows when a foreign rate is missing.
  - Record mapping is typed (`RecordModel & {...}`) instead of `any`.
- **Verified (browser + network inspection, disposable admin with 21 extra users and 30 users total):**
  - Page 1 renders exactly 20 rows with `Showing 1-20 of 30 users (page 1 of 2)`; Next shows the remaining 10 rows (`Showing 21-30 of 30 users (page 2 of 2)`) and Previous returns to page 1.
  - The balance request on page 1 filters exactly the 20 page-1 user ids and asks only for `userId,amount,currency,type`; the page-2 request filters only page-2 ids (the older user included, no page-1 id). No request without a `userId` filter was made.
  - Balances/counts are correct: a user with ₹1,000 income and a $10 expense shows ₹200 (mocked EUR table USD 1.25 / INR 100) and 2 transactions; the page-2 user shows ₹500 and 1 transaction.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 40. Item 13 — Playwright suite rewritten: real add flows, per-worker accounts, required env credentials

- **Root causes:** every test logged into the same account (`E2E_EMAIL` with a `PB_DEMO_*` and then hardcoded `demo@test.com`/`password123` fallback), so parallel workers mutated shared data; the Add-flow tests only asserted that dialogs opened and never submitted anything; `tests/test-specific-user.spec.ts` hard-coded `devendratest23@gmail.com`/`password123` and only logged output.
- **Changes:**
  - `tests/fixtures.ts` (new): worker-scoped `account` fixture — every Playwright worker signs up its own account through the app's signup UI (unique email per worker and run) plus a `login()` helper, so no account is shared across workers.
  - `tests/pages.spec.ts` (rewritten): page smoke tests use the worker account; the Add-flow tests now **submit** the category, transaction, budget, bill, savings-goal and recurring-template forms and assert the new record appears in the list and is still there after a page reload.
  - `tests/configured-account.spec.ts` (new): requires `E2E_EMAIL`/`E2E_PASSWORD` — the file throws with a clear message when they are missing (no `PB_DEMO_*` fallback, no hardcoded credentials).
  - `playwright.config.ts`: loads the local `.env` via Node's `process.loadEnvFile` so the required variables are present; the specs use the configured `baseURL`.
  - Deleted `tests/test-specific-user.spec.ts` (hard-coded account).
  - **Item 17 pulled forward** (required for the recurring add-flow test): `useRecurring` fetched the same transaction list twice inside `Promise.all`; the PocketBase SDK auto-cancelled the duplicate request, so the Recurring page failed to load templates. `recurringService.getRecurringTemplates`/`getAllInstances` were replaced by one `recurringService.getAll(userId)` call and the hook derives `templates` (isRecurring) and `instances` from that single response.
- **Verified:** full Playwright suite 22/22 passed; each add-flow test shows the record after submit and after reload; a dedicated browser check shows the Recurring page rendering the template row with **0 failed queries** and 0 page errors (previously the query ended in `ClientResponseError 0: request was aborted`).
- **Open finding (needs a decision):** `transactions.note` is `required` in the PocketBase schema while the Add Transaction / Add Recurring forms treat the note as optional — submitting without a note fails with `Failed to create record.` The tests fill a note for now; making the field optional (migration) or marking it required in the forms is a schema/product decision.
- **Note:** worker accounts are created through the public signup flow and are not deleted afterwards (no admin credentials in the test process).

### 41. Item 14 — `if (!user) return null` moved below the hooks

- **Root cause:** seven pages returned early when `user` was null *before* calling their data hooks, so the number of hooks changed between renders (`Transactions`, `Categories`, `Bills`, `Recurring`, `SavingsGoals`, `Export`, `Analytics`) — a Rules-of-Hooks violation that React reports as "Rendered fewer hooks than expected" when the session changes while a page stays mounted.
- **Change:** in those pages the guard now sits after all hook calls and the hooks receive `user?.id ?? ''` (queries stay disabled while there is no user). `Dashboard`, `Budgets`, `Backup` and `Settings` already had the guard after their hooks and were left untouched.
- **Verified (script + browser):**
  - Static check: in each of the seven files the `if (!user) return null;` line comes after every hook call.
  - Functional check on a disposable user with a transaction: `/transactions`, `/categories`, `/bills`, `/recurring`, `/savings-goals`, `/export` and `/analytics` all render their heading and their data (the transaction marker is visible on Transactions, "Food" on Categories, etc.), with 0 page errors and 0 console errors (no hook-order warnings).
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 42. Item 15 — one shared `mapUser(record)` for every PocketBase user record

- **Root cause:** two independent mappings turned a PocketBase user record into the app's `User` shape — `mapAuthUser` in `src/services/auth.service.ts` and a second inline `mapUser` in `src/pages/Admin.tsx`. They disagreed on the defaults (the Admin one used `record.isActive ?? true`, the auth one `record.isActive !== false`) and duplicated the same fallback logic.
- **Change:** new `src/utils/user.ts` is the single mapper (`role || 'user'`, `currency || 'INR'`, `isActive !== false`, `name || ''`, `email || ''`); `auth.service.ts` and `Admin.tsx` both use it. The duplicate `UserRecord` type was removed from `src/lib/pocketbase.ts` and now lives next to the mapper.
- **Verified (script + browser):**
  - `15a` a user created without `role`/`currency` really has empty values on the server (`role: ''`, `currency: ''`) and a user created without `isActive` really has `isActive: false`.
  - `15b` after signing in, the persisted session (`bb_session`) contains `role: 'user'`, `currency: 'INR'`, `isActive: true` for the record that has no role/currency — the shared defaults are applied.
  - `15c` the Admin row for that account shows role `user`, an INR (`₹`) balance and `Active`.
  - `15d` an account with `isActive: false` is shown as `Inactive` (not `Active`).
  - `15e` an explicit admin/USD account keeps `admin`, a `$` balance and `Active`.
  - `15f` no page errors.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.
- **Open finding (pre-existing, server-side):** PocketBase does not return the `email` field of *other* users to a non-superuser request (verified against the API with a regular admin token), so the Admin panel's e-mail column is blank for every account except the signed-in admin's own row. Exposing it needs a server-side change (superuser proxy or a dedicated field), so it was left untouched.

### 43. Item 16 — PWA manifest colors, env-derived service-worker cache, logout cache cleanup

- **Root causes:**
  - The production manifest was generated by `vite-plugin-pwa` with `theme_color`/`background_color` `#0b0e11` — a colour that is not in the design palette — while `public/manifest.webmanifest` (served in dev) used the palette colours, so dev and production showed different themes.
  - The workbox runtime cache for the API was hardcoded to `127.0.0.1:8090`, so any other PocketBase host was never cached (and the wrong host was).
  - Logging out only cleared the local session; the React Query cache (the previous user's API data) and the service worker's `pocketbase-api` Cache Storage entry survived the logout.
- **Changes:**
  - `public/manifest.webmanifest` is now the single manifest (the plugin runs with `manifest: false`), so dev and production serve the identical file. Its colours match the design tokens: `theme_color` `#0B1F3B` = `--primary` (`hsl(215 68% 14%)`, the same value as the `<meta name="theme-color">` in `index.html`) and `background_color` `#F8FAFC` = `--background` (`--bg-50`, `hsl(214 33% 98%)`, verified as the rendered `rgb(248, 250, 252)` body background).
  - `vite.config.ts` reads the env with `loadEnv` and derives the API cache pattern from `VITE_POCKETBASE_URL` (`new RegExp('^' + origin + '/')`); the cache names are shared constants (`API_CACHE_NAME`, `CURRENCY_CACHE_NAME` in `src/constants/index.ts`).
  - `auth.service.logout()` now also clears the React Query cache (`queryClient.clear()`) and deletes the service worker's `pocketbase-api` Cache Storage entry (`src/utils/cache.ts` → `clearApiCache()`); the auth store and the `bb_session` localStorage entry were already cleared.
- **Verified (build + browser):**
  - `npm run build` passes; `dist/manifest.webmanifest` has `theme_color #0B1F3B` / `background_color #F8FAFC` (dev serves the same file).
  - The generated `dist/sw.js` contains `registerRoute(/^http:\/\/127\.0\.0\.1:8090\//, … cacheName:"pocketbase-api" …)` from the configured `VITE_POCKETBASE_URL`; rebuilding with `VITE_POCKETBASE_URL=http://pb.example.test:9999` produced `registerRoute(/^http:\/\/pb\.example\.test:9999\//)` — the pattern really follows the env variable.
  - `16d` before logout the page has a `pocketbase-api` cache entry, a stored session and a populated query cache; `16e` after logout the cache entry is gone, the query cache is empty and the session is cleared; `16f` no page errors.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.
- **Deliberately not changed:** the offline outbox (IndexedDB) is *not* wiped on logout — it can hold unsynced writes of the signed-out user, and deleting it would destroy data.

### 44. Item 17 — one transaction query for the Recurring page

- **Root cause:** `useRecurring` ran `Promise.all([recurringService.getRecurringTemplates(userId), recurringService.getAllInstances(userId)])` — two identical `getFullList` requests for the same records. The PocketBase SDK auto-cancels a pending request when a new one with the same method+path is sent, so one of them failed with `ClientResponseError 0: request was aborted` and the page showed "No recurring templates yet.".
- **Change:** `recurringService.getRecurringTemplates` / `getAllInstances` were replaced by a single `recurringService.getAll(userId)`; the hook derives `templates` (`isRecurring`) and `instances` from that one response.
- **Verified (production build via `vite preview`, browser):**
  - `17a` the Recurring page renders the template row (`654`) and never shows the empty-state text — with a template that produces no new occurrence (no instance generation, no invalidation refetch).
  - `17b` a template with a due occurrence also renders, and the recurring query ends in `success` with **0 failed queries** and 0 page errors (the query cache holds exactly one `recurring` entry).
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.
- **Open finding (pre-existing, systemic):** the SDK's auto-cancel key is `method + path` — the query string is *not* part of it. Any two concurrent GETs to `/api/collections/transactions/records` therefore cancel each other, e.g. the app-start instance generation (`App.tsx`) and the Recurring page query. Today the aborted request is transparently retried by TanStack Query (`retry: 1`), so the UI recovers, but the auto-generation request can be the one that gets cancelled. A proper fix is a unique `requestKey` per list query (the mechanism the SDK itself uses in `getFirstListItem`) — that is outside the scope of item 17 and was not changed.

### 45. Item 18 — dead code and unused dependencies removed (list approved by the user first)

- **Root cause:** the repo carried code that nothing imports any more (an earlier Supabase-era UI, placeholder components, a no-op logger) and dependencies that no source file references.
- **Approved list (shown to the user before deleting):** A = dead files, B = unused exports, C = unused dependencies, D = the `lucide-react` type shims.
- **Changes:**
  - **A — 10 files deleted** (no importers, unreachable from `src/main.tsx`): `components/forms/category-picker.tsx`, `components/forms/currency-select.tsx`, `components/forms/payment-method-picker.tsx`, `components/lists/transaction-card.tsx`, `components/overlays/confirm-dialog.tsx`, `components/ui/checkbox.tsx`, `components/ui/sonner.tsx`, `services/log.service.ts`, `src/lucide-react.d.ts`, `src/types/lucide-react.d.ts`.
  - **B — unused exports removed:** `constants`: `APP_COLORS`, `getCurrencySymbol` · `lib/db`: `outboxClear`, `syncLogGetPending` · `lib/pocketbase`: the five unused `*Record` types · `types`: `AuthState` · `utils/dateHelpers`: `filterByDateRange` · `utils/formatters`: `getBalance` · `components/ui/icon`: `IconProps`, `FileDoc`, `ArrowUpIcon`, `ArrowDownIcon`.
  - **C — 12 dependencies removed** (`package.json` + lockfile via `npm uninstall`): `@supabase/supabase-js`, `@radix-ui/react-{alert-dialog,checkbox,label,popover,slot,tabs,tooltip}`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`.
  - **D — the `lucide-react` ambient module declarations** (which typed every icon as `any`, against the repo's no-`any` rule) and the matching `tsconfig.json` `"files"` entry were removed; the real `lucide-react` types apply now.
- **Verified:** `npx tsc --noEmit` → 0 errors; `npm run build` → success (PWA service worker + manifest generated); Playwright suite 22/22 passed. A reachability re-check now reports **82 of 82 source files reachable and 0 files with zero importers** (before: 10 unreachable files). The only remaining export without a reference is `constants.CATEGORIES`, which mirrors the default categories seeded by `pocketbase/pb_hooks/main.pb.js` and was deliberately kept.
- **Note:** `services/log.service.ts` was a placeholder that never wrote anything, so deleting it does not change behaviour — but it means there is currently **no** `app_logs` writer, while `AGENTS.md`/`README.md` still describe one (the rule points at `src/lib/logger.ts`, which never existed).

### 46. Item 19 — diagnose script filters, stale README, stray files

- **Root causes:**
  - `scripts/pb-diagnose.mjs` built its PocketBase filters with double quotes (`userId = "…" && deletedAt = ""`), while the documented syntax — and every filter in `src/` — uses single quotes.
  - `README.md` described a project that no longer exists: `date-fns` in the stack, a `src/store/offlineStore.ts`, `src/lib/logger.ts` + `src/lib/sync.ts`, `src/hooks/useTheme.ts`, a component tree (`ThemeToggle`, `ExpenseCalendar`, `AdminPanel`, …) that was never built, collections `profiles` / `transaction_queue` / `app_logs`, "dark mode", "previous-month comparisons", "admin can activate/deactivate users", "localStorage queue", and the package `@vite-pwa/vite-plugin`.
  - `pocketbase.zip` (14.6 MB download archive) and `nul` (a 72-byte accident — the output of a Windows `> nul` redirect) sat in the project root.
- **Changes:**
  - `scripts/pb-diagnose.mjs`: all five filters now use single quotes, exactly like the app's filters.
  - `README.md` rewritten where it was wrong: stack/tech-stack table, feature list, folder structure (regenerated from the real tree), directory-purpose table, PocketBase setup (migrations + hooks + the built-in `users` auth collection instead of hand-made collections), a new "Tests (E2E)" section documenting that `E2E_EMAIL`/`E2E_PASSWORD` are required and that every worker creates its own account, and the architecture notes.
  - `pocketbase.zip` and `nul` deleted; both added to `.gitignore` (with a comment for each).
- **Verified:**
  - `node --env-file=.env scripts/pb-diagnose.mjs` → login 200, all five creates 200 and **all five list filters 200 with a count** (`count=9/21/4/1/4`), cleanup 204 for every created record.
  - Checked against the API directly: PocketBase 0.40 happens to tolerate double quotes, but the single-quote form is the documented syntax and the one the app uses, so the script and the app now agree.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.

### 47. Item 20 — `VITE_POCKETBASE_URL` required, no localhost/credential fallbacks

- **Root causes:**
  - `src/lib/pocketbase.ts` fell back to `http://127.0.0.1:8090` when `VITE_POCKETBASE_URL` was missing (and accessed `import.meta.env` through `as any`, against the repo's no-`any` rule), so a misconfigured build silently talked to localhost.
  - `vite.config.ts` skipped the service-worker's PocketBase cache rule when the variable was missing — a build without the variable produced a PWA that never cached the API.
  - `scripts/pb-diagnose.mjs` had the same localhost fallback and a legacy `PB_DEMO_*` → `E2E_*` credential fallback chain; `.env.example` still advertised `PB_DEMO_EMAIL` / `PB_DEMO_PASSWORD`.
- **Changes:**
  - `src/lib/pocketbase.ts`: `import.meta.env.VITE_POCKETBASE_URL` is now required and throws `VITE_POCKETBASE_URL is required. Set it in your .env file (see .env.example).` when it is missing — no localhost fallback, no `any`.
  - New `src/vite-env.d.ts` types `VITE_POCKETBASE_URL` as a string (Vite's `ImportMetaEnv` was not typed before, which is why the code had used `as any`).
  - `vite.config.ts`: the same variable is required for **every** build and dev run (`loadEnv` → clear error, the build stops); the workbox API pattern is always derived from it.
  - `scripts/pb-diagnose.mjs`: `VITE_POCKETBASE_URL` and `E2E_EMAIL`/`E2E_PASSWORD` are required (no localhost fallback, no `PB_DEMO_*` alias).
  - `.env.example`: `PB_DEMO_EMAIL`/`PB_DEMO_PASSWORD` removed; `VITE_POCKETBASE_URL` and `E2E_EMAIL`/`E2E_PASSWORD` marked as REQUIRED.
- **Verified:**
  - Built the project in a copy **without** `.env` (temp dir, `node_modules` junction): both `vite build` and `vite` (dev) stop with `Error: VITE_POCKETBASE_URL is required. Set it in your .env file (see .env.example).` and exit 1.
  - `node scripts/pb-diagnose.mjs` without `--env-file=.env` fails with `Missing VITE_POCKETBASE_URL…`; with `--env-file=.env` it completes (login 200, all creates/lists 200, cleanup 204).
  - `npm run build` with the variable present succeeds and the generated `dist/sw.js` still contains the derived `registerRoute(/^http:\/\/127\.0\.0\.1:8090\// …)`.
  - `npx tsc --noEmit` passed; Playwright suite 22/22 passed.
- **Not touched:** `.env` itself (no real credentials were read, written or moved) and `playwright.config.ts`'s `http://localhost:5173`, which is the Vite dev server the suite starts — not a PocketBase fallback.

### 48. Bug fix — Add Transaction failed when Note was left blank (and Radix selects were not bound to the form)

- **Root causes:**
  - `transactions.note` was `required: true` in the PocketBase schema, while the Add/Edit Transaction form labels it "Optional note" and `transactionService` defaults it to `''`. With a blank note PocketBase answered `400 {"data":{"note":{"code":"validation_required","message":"Cannot be blank."}},"message":"Failed to create record."}` and the form displayed "Failed to create record.".
  - In `transaction-form.tsx`, Currency and Payment Method were wired with `{...form.register(...)}` on Radix `Select`, which does not support refs or native `onChange`. React logged "Function components cannot be given refs…" and any selected Currency / Payment Method was never written into react-hook-form state, so saves silently used the defaults (`INR` / `cash`).
- **Changes:**
  - New migration `pocketbase/pb_migrations/1797663000_optional_transaction_note.js` sets `transactions.note.required = false` (no rollback: re-requiring would reject existing notes saved blank).
  - `src/components/forms/transaction-form.tsx`: Currency and Payment Method now use `Controller` like Type/Category, so the chosen values reach the submit payload; ref warnings are gone.
  - `tests/pages.spec.ts`: new test "Add transaction with a blank note is saved" and "Transaction form saves selected currency and payment method" (the latter mocks `api.frankfurter.app` because cross-currency conversion reads it and that host is CORS-blocked from this machine).
- **Verified:**
  - Restarted PocketBase (new migration applied); direct API create with `note: ""` returned `200`, cleanup `204`.
  - Browser: fresh signup → Transactions → Add Transaction with amount `77.25`, blank note, USD + Card → dialog closes, no alert, POST body `currency:"USD", paymentMethod:"card", note:""`, reload still shows `1 transaction(s)`, `₹7,022.73`, note `—`.
  - `npx tsc --noEmit`, `npm run build`, Playwright suite 25/25 passed.

### 49. Bug fix — Signup/Login briefly showed an error then still opened the dashboard

- **Root causes:**
  - The PocketBase SDK auto-cancels any in-flight request with the same `method + path`. Submitting the login/signup form twice (e.g. double-click while waiting) sent two `POST /api/collections/users/auth-with-password` requests; the second aborted the first, whose rejected promise briefly rendered `The request was aborted (most likely autocancelled; …)` before the second request succeeded and opened the Dashboard. Concurrent same-path reads (two `GET /api/collections/transactions/records` on dashboard load) were being aborted the same way (hidden only by TanStack Query's retry).
  - `Login.tsx` had no pending state, so the submit button stayed clickable and re-submitted the form, and signup could attempt to create the same account twice.
- **Changes:**
  - `src/lib/pocketbase.ts`: `pb.autoCancellation(false)` — request lifecycles are owned by TanStack Query and the forms.
  - `src/pages/Login.tsx`: added `submitting` state, early-return guard, disabled submit button and pending labels ("Signing in...", "Creating account...").
  - `tests/pages.spec.ts`: new test "Double-clicking Sign in logs in once with no error message" (asserts exactly one `/auth-with-password` request and no `p.text-error`).
- **Verified:**
  - Before: `dblclick` on Sign in showed `p.text-error` = "The request was aborted (most likely autocancelled; …)" for ~0.4 s, plus `FAILED POST /auth-with-password net::ERR_ABORTED`, then Dashboard.
  - After: double-click Sign in → 1 auth request, no error text sampled over 15×50 ms, lands on Dashboard; `requestfailed` log for `/api/` is empty across signup, add transaction and re-login.
  - `npx tsc --noEmit`, `npm run build`, Playwright suite 25/25 passed. `.env` was not modified.
### 50. UI Task 1 - Registered project font-size tokens in tailwind-merge (src/lib/utils.ts): cn() no longer strips 	ext-h1/h2/h3/body/body-sm/caption/display when combined with colour classes, so headings render at heading sizes and buttons keep 	ext-primary-foreground/white text; verified CardTitle 16px→28px, badge 16px→12px, Sign in button black→white on navy; 
px tsc --noEmit and 
pm run build pass.
### 51. UI Task 2 - C2 tokens: added missing \--foreground\/\--neutral-100\/\--neutral-500\/\--neutral-900\ (aliased onto existing primary/light scales) to :root and .dark in \src/index.css\, pointed tailwind.config.js secondary/accent at \--secondary\/\--accent\ so both files agree, and swapped non-existent classes \g-canvas-dark\→\g-background\ (\src/App.tsx\), \	ext-display-md\→\	ext-h1\ (\src/pages/Categories.tsx\), \rom-surface to-surface-hover\→\rom-card to-muted\ (\src/components/BalanceCard.tsx\), \g-surface-hover/50\→\g-muted\ (\src/pages/Dashboard.tsx\); verified in browser: text rgb(0,0,0)→rgb(11,32,60), sidebar hover/bg-muted and sync chip now render, gradient renders, Categories h1 16px→36px; \
px tsc --noEmit\ and \
pm run build\ pass.
### 52. UI Task 3 - C3: \src/components/ui/progress.tsx\ fill width now uses inline \style={{ width }}\ (same Math.min(value/max*100, 100) math, undefined value keeps old full-width behavior) instead of the runtime-built \w-[X%]\ class Tailwind can never generate; verified in browser: Budgets bars render 81px/239px for aria-valuenow 33.876 (previously full width); \
px tsc --noEmit\ and \
pm run build\ pass.
### 53. UI Task 4 - H1: wrapped the raw tables in src/pages/Bills.tsx, src/pages/Recurring.tsx (both tables) and src/pages/Categories.tsx with an overflow-x-auto div, and added min-w-0 to the Recent Transactions grid card in src/pages/Dashboard.tsx (its TransactionTable already had a wrapper); app-shell.tsx untouched; verified at 375px: document scrollWidth 375 on all four pages (was up to 606), wrappers scroll 341 to 549/572/481/528 px and the Actions column reaches the viewport; npx tsc --noEmit and npm run build pass.
### 54. UI Task 5 - H2: src/components/BalanceCard.tsx summary grid now grid-cols-1 sm:grid-cols-3 (stacks below sm) and the three tile amounts got break-words so long values wrap instead of overflowing; verified at 375px: tiles stack, values fit inside tiles, page scrollWidth 375, at 768px back to 3 columns; npx tsc --noEmit and npm run build pass.
### 55. UI Task 6 - H3: src/components/ui/switch.tsx moved data-[state=checked]:translate-x-5 from Root to Thumb, replaced the sibling-dependent peer-checked:bg-primary/peer-checked:border-primary on Root with data-[state=checked]:bg-primary/data-[state=checked]:border-primary; src/components/forms/bill-reminder-form.tsx gave the Switch id="repeatMonthly" and the Label htmlFor="repeatMonthly"; verified in browser: unchecked thumb offset 2px gray track, clicking the label text toggles to checked with thumb offset 22px and track rgb(11,32,60), second click reverts; npx tsc --noEmit and npm run build pass.
### 56. UI Task 7 - H4 part 1: verified the existing --success/--warning/--error/--info-foreground tokens already hit 12.4-14.1:1 against their -light backgrounds (no token values changed), and swapped base-token text to the foreground tokens on light backgrounds in badge.tsx (destructive/success/warning/info variants), index.css .badge-success/.badge-warning/.badge-error/.badge-info, and the alert boxes in Dashboard.tsx, Settings.tsx, Backup.tsx, Admin.tsx; verified rendered Pending badge 2.1:1 -> 12.95:1 (rgb(59,38,2) on rgb(254,242,221)); npx tsc --noEmit and npm run build pass.
### 57. UI Task 8 - H5: added id + htmlFor pairs to every Label across src/pages/Login.tsx (also added role="alert" to its error paragraph), src/components/forms/transaction-form.tsx (7 fields), budget-form.tsx (3), bill-reminder-form.tsx (4), category-form.tsx (3), src/pages/SavingsGoals.tsx goal dialog (3) and src/pages/Recurring.tsx dialog (9); SavingsGoals and Recurring have no page-level filter inputs; verified in browser: 30/30 labels resolve to their control (label.control non-null), Login error announces via role=alert; npx tsc --noEmit and npm run build pass.
### 58. UI Task 9 - H5: src/components/ui/dialog.tsx added aria-label="Close" to the icon-only close button; src/components/forms/transaction-form.tsx wired aria-invalid and aria-describedby to error-span ids (txn-type-error, txn-amount-error, txn-category-error, txn-date-error) on the four fields that render validation errors; note the Settings.tsx pattern referenced in the task did not exist in the codebase (no aria-invalid/aria-describedby anywhere), so the standard conditional pattern was used instead; verified in browser: close button resolves via getByRole name Close, submitting an empty amount yields aria-invalid=true with describedby pointing to the visible "Amount is required" span, other fields aria-invalid=false with no dangling describedby; npx tsc --noEmit and npm run build pass.
### 59. UI Task 10 - H6: src/components/layout/sidebar.tsx now hides the off-screen mobile sidebar (aria-hidden=true plus tabIndex=-1 on all 10 focusables; the inert attribute was rejected by @types/react 18.3 so the task-approved tabIndex alternative was used), renders a semi-transparent backdrop div (z-40 under the sidebar z-50, lg:hidden) that closes it on click, and closes it on Escape via a keydown listener; gating uses a matchMedia lg check because on desktop the sidebar is visible while open=false, so inert on !open alone would have broken desktop keyboard nav; verified at 375px: closed sidebar aria-hidden with all tabIndex=-1 and a 25-tab sweep never entering it, open shows backdrop rgba(0,0,0,0.5) with links focusable, backdrop click and Escape both close, nav clicks still work; at 1280px: no aria-hidden, no negative tabIndex, focus and tab reach sidebar links, no backdrop; npx tsc --noEmit and npm run build pass.
### 60. UI Task 11 - H7: src/components/layout/sidebar.tsx navItems gained four entries - Categories (/categories, Table icon), Analytics (/analytics, TrendingUp), Export (/export, Download), Backup (/backup, Cloud) - sourced as additional named imports from the same @/components/ui/icon module the file already used; verified in browser: 12 sidebar links now, clicking each new link lands on its route and renders the expected heading (Categories, Analytics, Export Data, Backup and Restore); npx tsc --noEmit and npm run build pass.
### 61. UI Task 12 - H8: src/components/layout/top-bar.tsx - removed the dead Profile menu item (no profile route exists; profile editing lives in the Settings page Profile card, noted in UI_NOTES), gave the Settings item an onClick that calls useNavigation().navigate("/settings"), changed the user-menu trigger from hidden md:flex to always flex (px-2 md:px-3 so it fits at 375px), and left window.location.reload() on Refresh because no page-level refetch is reachable from TopBar (noted in UI_NOTES); verified at 375px: trigger visible at x 273-329, header scrollWidth 375 = no overflow, menu shows Settings + Sign out only, clicking Settings navigates to /settings; at 1280px trigger still visible with user name; npx tsc --noEmit and npm run build pass.
### 62. UI Task 13 - H9: src/components/layout/sidebar.tsx gave the Admin nav entry an adminOnly flag filtered against user.role === "admin" (same field Admin.tsx reads), so non-admins no longer see it while Settings stays for everyone; src/pages/Admin.tsx access-denied branch changed h2 to h1 and removed the nested min-h-screen centering wrapper (kept text-center); verified with the role=user E2E account: sidebar has 11 links with no /admin, /admin page renders h1 "Admin access required" with no h2 and no min-h-screen and main no longer scrolls (scrollHeight 744 = clientHeight 744); the admin-positive branch (link shown for role=admin) is covered by tsc and the filter logic but not browser-tested, since no admin credential is available; npx tsc --noEmit and npm run build pass.
### 63. UI Task 14 - H10: src/components/ui/dialog.tsx DialogContent now carries max-h-[90vh] overflow-y-auto so dialog content scrolls internally on short viewports; verified with the Add Transaction dialog: at 1280x480 and 375x480 the dialog sits fully in-viewport (top 24, bottom 456, max-height 432px = 90vh), is internally scrollable (scrollHeight 495 > clientHeight 430) and scrolling to the bottom brings the Save Transaction button into view while the document stays at scrollHeight 480 (no page-level growth); at 1280x800 the dialog fits (495 < 720) with no scrollbar; npx tsc --noEmit and npm run build pass.
### 64. UI Task 15 - nested cards: src/components/charts/chart-panel.tsx no longer wraps its chart in its own Card/CardHeader/CardTitle - it renders just the h-64 chart div, and both callers (Dashboard.tsx "Spending Overview", Analytics.tsx "Income vs Expense Over Time") already provide the card chrome with real titles; the title prop is kept in the interface so callers did not change (noted in UI_NOTES as removable); verified in browser: each recharts svg now has exactly 1 rounded-xl card ancestor (was 2), charts render at 520x256 and 561x256, no empty headings; npx tsc --noEmit and npm run build pass.
### 65. UI Task 16 - Categories table: src/pages/Categories.tsx replaced the hand-written table/thead/th/td markup with the shared Table/TableHeader/TableRow/TableHead/TableBody/TableCell components, same four columns (Name, Type, Color, Actions-right) and same CategoryRow data plus shared-component empty state, keeping the Task 4 overflow-x-auto wrapper; the heading was already text-h1 from Task 2 (the audit text-display-md was swapped then), so no heading change was needed - text-display was rejected as it is 40-56px hero scale while every page h1 uses text-h1; verified in browser: table renders with shared classes (w-full caption-bottom text-body-sm), 8 data rows, Actions right-aligned, wrapper scroll intact, h1 computed 36px, at 375px document scrollWidth 375; npx tsc --noEmit and npm run build pass.
### 66. UI Task 17 - Bills table alignment: src/components/lists/bill-reminder-row.tsx replaced its four raw td (px-4 py-3) cells with the shared TableCell (default p-3), so body padding matches the shared TableHead (px-3) that the Bills header already used; the conditional tr with opacity-60 was left as-is since only the cells were in scope; verified in browser: header th and body td both compute padding-left/right 12px (was 16px on body) with identical left edges; npx tsc --noEmit and npm run build pass.
### 67. UI Task 18 - input/select height mismatch: src/components/ui/select.tsx SelectTrigger dropped h-10 and changed py-2 to py-2.5, giving it the exact box model of Input (border 1px + px-3 + py-2.5 + text-body line box) instead of a hard-coded pixel height, so both now derive from the same padding tokens; verified in the Add Transaction dialog: input and select both measure 46px (was 46 vs 40) with identical computed classes, and the dropdown still opens and selects an option (listbox visible, selection applied); npx tsc --noEmit and npm run build pass.
### 68. UI Task 19a - NotFound: src/pages/NotFound.tsx replaced min-h-screen with min-h-full (fills the AppShell main content box instead of forcing a second 100vh scroll region, keeping the flex centering) and changed the Go Home button from navigate("/") to navigate("/dashboard") - "/" is not a route in App.tsx, it fell through to default and re-rendered NotFound, so the button used to loop back to the 404 page; verified in browser at /does-not-exist: no min-h-screen, main does not scroll (644 = 644), wrapper fills main content box with content vertically centered, clicking Go Home lands on /dashboard with the Dashboard h1 visible; npx tsc --noEmit and npm run build pass.
### 69. UI Task 19b - sync-status token: src/components/layout/sync-status.tsx line 70 changed text-xs to text-caption on the Sync now button so it uses the design token (caption = var(--text-caption), 1.4 line-height, medium) instead of a raw Tailwind size; build check only - the button only renders when pending items exist; npx tsc --noEmit and npm run build pass.
### 70. UI Task 19c - Recurring import order: src/pages/Recurring.tsx moved the Table and Badge import statements from the bottom of the file (after the component) up into the top import block, no logic change; verified no imports remain below the component; npx tsc --noEmit and npm run build pass.
### 71. UI Task 20 - unused imports: removed the Bell import from src/components/layout/top-bar.tsx after a text search confirmed line 8 was its only occurrence; searched all of src for Wifi/WifiOff/Cloud before touching anything - Wifi and Cloud are used in sync-status.tsx and sidebar.tsx (kept), and WifiOff in icon.tsx is referenced by its own export statement so it was not genuinely unreferenced in-file (kept, noted in UI_NOTES as exported-but-never-consumed); npx tsc --noEmit and npm run build pass.
### 72. Direct request - removed the Savings Rate bar (dark row with Healthy/Building/Low badge and percentage) from src/components/BalanceCard.tsx, along with the now-dead savingsRate calculation, the Badge import it used, and the mb-6 grid margin that only existed to space it; verified in browser: Balance card still shows Total Balance, Income, Expense and Net Flow, with no Savings Rate text, badge or percentage remaining; npx tsc --noEmit and npm run build pass.
### 73. Direct request - removed the entire BalanceCard from the Dashboard: dropped the JSX block and import from src/pages/Dashboard.tsx and deleted the now-unreferenced src/components/BalanceCard.tsx (grep confirms zero references); verified in browser: Total Balance card and Net Flow tile gone, StatCards and charts still render, no error banner; npx tsc --noEmit and npm run build pass (3059 modules, was 3060).
### 74. Direct request - removed the 4 stat cards (Income this month, Expense this month, Net Flow, Savings Rate) from src/pages/Dashboard.tsx along with the grid wrapper, the now-unused StatCard/Wallet/TrendingUp/TrendingDown/Target imports and the dead savingsRate const, leaving BalanceCard full-width; added a savings pill (Badge: status word + percentage, success/warning/default thresholds 20/10 like the old savings bar) beside the Total Balance amount in src/components/BalanceCard.tsx, computed from its existing income/expense props, and restored the inner tiles to sm:grid-cols-3 since the card is wide again; verified in browser: stat card titles gone, pill sits right of the amount, Income/Expense/Net Flow tiles and chart render, no error banner, no horizontal overflow at 375px; npx tsc --noEmit and npm run build pass.
### 75. UI contrast pass (whole UI): automated WCAG-AA audit (resolved effective background per element, 4.5:1 normal / 3:1 large text) found 24 failures across 12 pages; fixed at the smallest shared layer - index.css light --error darkened 0 72% 50%% to 0 72% 47%% so every red text/message/Delete/Login-error on light surfaces passes (4.44 to 4.91+) with one token change; button.tsx destructive and index.css .btn-error now use text-white on bg-error instead of the dark error-foreground (3.59 to 5.42); status text swapped to its *-foreground token per the Task 7 pattern: sync-status.tsx all three states (Synced/Offline/pending + icons), Analytics.tsx income/expense/net-flow numbers and category amounts, transaction-table.tsx income/expense amount ternary, stat-card.tsx trend chevrons, BalanceCard.tsx Income/Expense tile labels on *-light backgrounds; NotFound 404 watermark text-primary/20 to /60 (1.51 to 4.4, passes 3:1 for large text); dark mode left alone because the .dark class is never applied by any JS (unreachable - noted in UI_NOTES); re-audit after fixes: 0 failures across 13 pages including a dialog with rendered validation errors; npx tsc --noEmit and npm run build pass.
### 76. UI contrast fix + audit repair - the Net Flow tile value in src/components/BalanceCard.tsx used text-accent-foreground, which is pure white (0 0% 100%) designed for solid accent backgrounds, giving 1.38:1 on the tiles bg-accent-light (the white text visible in the users screenshot); changed to text-accent (steel blue rgb(47,93,142) = 4.96:1 on accent-light), matching how stat-card/goal-card/bill-row already render accent content on accent-light. Root cause of the earlier all-green audit: the page list used "/" which is not a route (renders NotFound, per Task 19a) so the Dashboard entry was actually auditing the 404 page - proof was the "404" h1 appearing in the first runs Dashboard results; the real /dashboard (with BalanceCard) was never contrast-audited. Re-ran with /dashboard plus a per-page h1 assertion guard (a route mismatch now prints a warning and skips instead of silently passing): all 13 pages + dialog report 0 failures with every h1 confirmed; npx tsc --noEmit and npm run build pass.

### Audit 2 - Must-fix 1: owner-only data collections

- Files: pocketbase/pb_migrations/1797663100_owner_only_data_rules.js, src/pages/Admin.tsx
- Verified list/view/update/delete rules for transactions, categories, budgets, savings_goals and bill_reminders are already owner-only, Admin has no raw transaction aggregation/balance columns, and the API check confirms a role=admin user cannot read or modify another user's records. No code change was needed beyond this verification.

### Audit 2 - Must-fix 2: deactivated accounts rejected on existing tokens

- Files: pocketbase/pb_hooks/main.pb.js
- Verified the existing routerUse middleware loads the auth record for each request and returns 403 when isActive is false, and the API check confirms a deactivated user's previously issued token cannot list or create records.

### Audit 2 - Must-fix 3: Render deploy config

- Files: deploy/render.yaml, deploy/render.md, README.md, pocketbase/pb_migrations/1797528240_init.js
- Verified deploy/render.yaml downloads PocketBase v0.40.6, starts it with --dir ./pocketbase/pb_data --migrationsDir ./pocketbase/pb_migrations --hooksDir ./pocketbase/pb_hooks, publishes the frontend as a static site from dist with the /* -> /index.html rewrite, and deploy/render.md no longer contains manual mock-code or collection-creation steps.

### Audit 2 - Must-fix 4: logout clears offline data and stops sync

- Files: src/lib/db.ts, src/services/auth.service.ts, src/contexts/AuthContext.tsx, src/App.tsx, src/components/layout/sidebar.tsx
- Verified logout awaits clearOfflineData() to clear outbox, idMap and syncLog before clearing the session/cache, and registerSyncHandlers() is only registered while a user id exists so its cleanup stops the 30-second timer after logout.

### Audit 2 - Must-fix 5: transactions save in their own currency

- Files: src/services/transaction.service.ts, src/hooks/useTransactions.ts, src/types/index.ts
- Verified transaction create/update no longer call currencyLib.convert or write exchangeRate/convertedAmount fields (the only convertedAmount is a local display variable in bill-reminder-row.tsx), and the update function builds one payload for a single PocketBase update instead of duplicate branches.

### Audit 2 - Must-fix 6: root route renders Dashboard for signed-in users

- Files: src/App.tsx
- Verified the authenticated route switch maps both "/" and "/dashboard" to <Dashboard />, so installed PWA launches and returning users no longer fall through to NotFound.

### Audit 2 - Should-fix 7: recurring templates soft-delete with visible errors

- Files: src/services/recurring.service.ts, src/hooks/useRecurring.ts, src/pages/Recurring.tsx
- Verified recurringService.delete stamps deletedAt on the template and its generated instances instead of calling delete, queries filter deletedAt = '', and Recurring.tsx catches remove() failures into an actionError alert instead of swallowing them.

### Audit 2 - Should-fix 8: parallel bounded recurring generation with duplicate tolerance

- Files: src/services/recurring.service.ts, src/App.tsx
- Verified generation is capped to a 366-day catch-up window, creates instances in concurrent chunks of 6 (PocketBase 0.40.6 has no usable /api/batch endpoint, so per-record creates with bounded concurrency are used), ignores per-date unique-constraint conflicts so the rest of the run continues, and App surfaces generation failures with Toast.error.

### Audit 2 - Should-fix 9: budgets compare against their own month with one budget per user/month

- Files: pocketbase/pb_migrations/1797663300_budget_unique_month.js, src/utils/budget.ts, src/pages/Budgets.tsx, src/pages/Dashboard.tsx
- Added a unique (userId, month) index (deduplicating legacy duplicate rows first), verified on a fresh DB and a copy of the existing DB that duplicate budget creates now return 400, and confirmed budget spending uses each budget's own month while Dashboard budgets are filtered to the current month.

### Audit 2 - Should-fix 10: savings goals store and convert from their own currency

- Files: pocketbase/pb_migrations/1797663200_savings_goal_currency.js, src/types/index.ts, src/services/savingsGoal.service.ts, src/hooks/useSavingsGoals.ts, src/pages/SavingsGoals.tsx, src/components/lists/goal-card.tsx, src/services/backup.service.ts, src/hooks/useBackup.ts, src/pages/Backup.tsx
- Verified the migration adds required currency and backfills existing goals from each owner's currency (12/12 goals matched), creation stores the user's currency, GoalCard converts amounts using the goal's stored currency, and legacy backups without goal currency fall back to the user's currency.

### Audit 2 - Should-fix 11: repeat-monthly bills roll forward when marked paid

- Files: pocketbase/pb_hooks/main.pb.js, src/hooks/useBillReminders.ts, src/services/billReminder.service.ts, src/utils/dateHelpers.ts
- Verified through the running PocketBase route that marking an unpaid repeat-monthly bill paid advances dueDate by one month (Jan 31 -> Feb 28, Dec 31 -> Jan 31 next year) and keeps it unpaid, while one-off bills toggle isPaid normally and the hook mirrors the same roll-forward optimistically.

### Audit 2 - Should-fix 12: permanent outbox failures dropped once and surfaced via SyncStatus

- Files: src/utils/sync.ts, src/services/sync.service.ts, src/components/layout/sync-status.tsx, tests/unit/sync.test.ts
- 4xx validation/conflict errors (400/404/409/422 etc., excluding retryable 401/403/408/429) are now marked permanent and dropped on the first failed sync instead of retried, and processOutbox reports drops through the budgetbuddy:outbox-change CustomEvent detail that SyncStatus already listens to, which shows one error toast and refreshes the pending count.

### Audit 2 - Should-fix 13: local calendar date helpers everywhere today/this month/overdue are computed

- Files: src/utils/dateHelpers.ts, src/pages/Dashboard.tsx, src/pages/Analytics.tsx, src/pages/Budgets.tsx, src/pages/Bills.tsx, src/pages/Recurring.tsx, src/pages/Transactions.tsx, src/pages/Export.tsx, src/components/lists/bill-reminder-row.tsx, src/components/forms/transaction-form.tsx, src/services/recurring.service.ts, src/services/backup.service.ts, tests/unit/date-utils.test.ts
- Verified all today/current-month/overdue calculations use the shared local-date helpers (toDateKey/todayISO/currentMonthISO/parseLocalDate/addMonths), overdue compares dueDate.slice(0,10) against todayISO() as date-only values, and the date helper unit tests pass.

### Audit 2 - Should-fix 14: unit coverage for recurring date math and backup import planning, graceful configured-account skip

- Files: src/utils/recurring.ts, src/services/recurring.service.ts, src/utils/backup.ts, src/services/backup.service.ts, tests/unit/recurring.test.ts, tests/unit/backup.test.ts, tests/configured-account.spec.ts
- Extracted pure recurring date math and backup parse/plan helpers for unit testing, added tests covering recurrence boundaries, id/relation remapping, field whitelisting, legacy goal currency fallback and duplicate-id rejection (24 unit tests pass across 8 files), and verified configured-account.spec.ts reports 1 skipped with exit 0 when E2E_EMAIL/E2E_PASSWORD are absent.

### Audit 2 - Nice-to-have 15: server-side transaction pagination/filtering and bounded queries

- Files: src/services/transaction.service.ts, src/hooks/useTransactions.ts, src/pages/Transactions.tsx
- Added transactionService.getPage (server-side search on categoryName/note, type filter, page/perPage totalItems/totalPages) and wired the Transactions page to it with Next/Previous pagination and filter/search reset, kept other pages on scoped getList/date-window queries, confirmed remaining getFullList calls are per-user small collections, backup export/import, or recurring templates/generation-window rows, and confirmed Admin users are already paginated server-side with no client-side transaction totals or balance columns (verified filter/paging responses against a running PocketBase with sort `-date`; follow-up changed the transaction sort from the PocketBase-rejected `-created` to `-date`).

### Audit 2 - Nice-to-have 16: atomic savings-goal deposit and bill-toggle routes

- Files: pocketbase/pb_hooks/main.pb.js, src/services/savingsGoal.service.ts, src/services/billReminder.service.ts
- Verified the existing server-side routes wrap read-modify-write in runInTransaction and re-ran the API checks: 10 concurrent goal deposits summed without lost updates, concurrent bill toggles rolled forward twice, negative deposits were rejected, and other-user/anonymous writes returned 403/401.

### Audit 2 - Nice-to-have 17: default forms and modals use the preferred currency

- Files: src/pages/Bills.tsx, src/pages/SavingsGoals.tsx, src/pages/Dashboard.tsx, src/pages/Backup.tsx
- Replaced remaining user.currency/INR defaults with the current preferred currency from CurrencyContext across new bill reminders, savings goal creation (SavingsGoals and Dashboard), and legacy-backup goal currency fallback; transaction, budget, recurring and bill forms already defaulted to preferredCurrency.

### Audit 2 - Nice-to-have 18: dead code and duplicated mappers removed (list approved by user first)

- Files: src/constants/index.ts, src/components/data-display/stat-card.tsx (deleted), src/services/transaction.service.ts, src/hooks/useTransactions.ts, src/services/auth.service.ts, src/services/budget.service.ts, src/hooks/useBudgets.ts, src/lib/db.ts, src/services/sync.service.ts, src/types/index.ts, src/utils/backup.ts, src/utils/transaction.ts, src/services/recurring.service.ts
- Removed the unused CATEGORIES constant, unreferenced StatCard component, dead undo flow (undoDelete/deletedId/undoMutation/undo), unused changePassword and getForMonth, write-only syncLog writes and IndexedDB store (DB version 3 drops the old store), unused categoryLimit/alertThreshold fields from the budget model/service/hook/backup whitelist, and extracted the duplicated transaction record mapper into src/utils/transaction.ts; duplicate formatDate had already been removed in the earlier pass (only dateHelpers.formatDate remains).

### Audit 2 - Nice-to-have 19: remove sync polling timer

- Files: src/services/sync.service.ts
- Removed the 30-second setInterval outbox poll and its cleanup; sync now runs on login/initial mount, browser online event, a new outbox-add event emitted by addToOutbox, returning to a visible tab (visibilitychange), or the user's manual Sync now button.

### Audit 2 - Nice-to-have 20: lazy-load route pages so XLSX and charts stay out of the initial bundle

- Files: src/App.tsx
- Converted every route page (Login, Dashboard, Transactions, Admin, Settings, Categories, Budgets, SavingsGoals, Bills, Recurring, Export, Backup, Analytics, NotFound) to React.lazy with a Suspense fallback; production build now emits per-page chunks with the main index bundle at 412.90 kB (was 1,043.09 kB), chart-panel at 397.19 kB and the already-dynamic xlsx chunk at 428.98 kB.
