# BudgetBuddy Compliance Audit (Step 0)

**Date:** 2026-12-27
**Scope:** The BudgetBuddy web app (React/Vite frontend + PocketBase backend), its documented Render/GitHub deployment, and the repository. This is an engineering audit, not legal advice. Every legal page is marked as a template.

## Summary of the 10 items

| # | Area | What the code/deployment actually does | Risk | Action (step) |
|---|------|------------------------------------------|------|---------------|
| 1 | Data collected, storage, retention | Account: email, full name (`name`), password hash (PocketBase built-in), preferred currency, optional avatar file, `role`, `isActive`, timestamps. Financial: transactions (amount, type, currency, category id/name, payment method, optional note, date, recurrence fields, `clientId`, `parentTransactionId`, schema fields `exchangeRate`/`convertedAmount`, `deletedAt`), categories (name, type, color, `isCustom`), budgets (month, total limit, currency, category relation, `categoryLimit`, `alertThreshold`), savings goals (name, target/current amount, currency, target date), bill reminders (name, amount, currency, due date, paid, repeat monthly). Client: `localStorage`, IndexedDB (`budgetbuddy`: `outbox`, `idMap`), Cache Storage (API responses, currency rates, Workbox precache). No app cookies. PocketBase writes request logs (URL, method, status, IP and auth id when enabled). Hourly DB backup is AES-256-CBC encrypted and kept as the newest 48 GitHub releases (~48 h) in a private repo; the unencrypted backup exists briefly on the runner and Render. Soft-deleted records are hard-deleted by a cron after ~1 minute. | Medium: broad financial data, backups outlive deletion, logs may hold IPs, schema has unused fields (`exchangeRate`, `convertedAmount`, `categoryLimit`) | Step 3: minimise signup payload and unused logs/PII, set log retention 7 days and disable IP logging via migration, delete account incl. soft-deleted rows, document 48 h backup retention. Step 1: Privacy Policy states all of this. |
| 2 | Third parties | Render (PocketBase backend, sees all data + backups during restore), frontend host Cloudflare Pages/Netlify (static files only, sees IP/UA in standard access logs), GitHub Actions + private backup repo (hourly encrypted backup; runner holds plaintext briefly), Google Fonts (page load requests CSS from `fonts.googleapis.com` and fonts from `fonts.gstatic.com`, exposing visitor IP/UA; no financial data), Frankfurter (`api.frankfurter.app` receives only currency codes, no personal data). Optional keep-alive monitor (UptimeRobot/cron-job.org) pings only `/api/health`. No analytics, ads, payment processor, error-reporting SaaS, or notification SaaS. | Medium: third-party font requests are an unnecessary data flow and contradict "no third-party scripts"; hosting/backups mean data is not "only on a server you own" | Step 4: self-host fonts with licence files, remove Google Fonts links, tighten CSP, keep Frankfurter (codes only) and document final list. Step 1/5: disclose hosts, backups, operator access, and Frankfurter. |
| 3 | Unsupported claims | Landing: "your data stays on a server you own", "Self-hosted on your own server — you control the machine and the data", "No third-party scripts or cookies", "No mandatory cloud sync — self-host only", "No tracking", "Self-hosted" footer/meta, CTA "Self-host the backend on Render's free tier". README: "Max ~20" users, "Every user's financial data stays completely private", "self-hosted on Render free tier". Some are false for the documented hosted setup (data lives on Render + GitHub backups; Google Fonts is a third-party request; app requires a configured PocketBase; operator/superuser technically has DB access). No fake reviews/testimonials/user counts found. Privacy section claim "admins cannot see transaction data" is true for the app admin role via PocketBase rules, but the server operator/superuser can access the database and backups. | High: misleading privacy/security claims | Step 5: rewrite Landing and README copy honestly, state free/no hidden fees, keep no fake social proof. Step 1: Privacy Policy discloses operator/server access and backups. |
| 4 | Dark patterns | Unsynced-logout uses `window.confirm` with "You have N unsynced changes. Log out and discard them?" (OK/Cancel ambiguous). Backup import uses `window.confirm` (OK/Cancel ambiguous). No pre-ticked consent (consent not collected at all yet), no fake urgency, no confirm-shaming, no hidden charges, no forced continuity, no obstruction. Account deletion does not exist yet. | Medium: destructive actions with unclear confirm copy; missing consent UI | Step 2: unticked consent checkbox + non-blocking storage notice. Step 3: plain delete-account dialog (type DELETE or password; no guilt copy). Step 5: replace both `window.confirm` calls with explicit labelled dialogs. |
| 5 | Fake reviews / social proof | No testimonials, ratings, user counts, customer logos, awards, or press badges anywhere in the app. Hero figures (`₹52,000` etc.) are illustrative demo values inside an `aria-hidden` mock panel; README "Max ~20 users" is a capacity note, not social proof. | None | Step 5: add no social proof; keep demo mock clearly illustrative. |
| 6 | Fees / payments / refunds | No payment, subscription, donation, ad, or affiliate code in the repo. App is free. | Low / N/A | Step 1 Terms: "Free service, no payments, no refunds" section, state refund policy must change if payments are added. Step 5: state free with no hidden fees on Landing. |
| 7 | Emails | Only transactional password reset (PocketBase `requestPasswordReset` from Admin page) when SMTP is configured. No marketing, newsletters, digests, or notification emails. No self-service email verification requirement observed. | Low: if SMTP is added, the default reset template lacks operator identity/contact | Step 1/5: state transactional-only emails; document that operator name/contact must be in PocketBase email templates if SMTP is enabled; no unsubscribe needed. |
| 8 | Accessibility | `index.html` has `lang="en"`; per-route titles via `PAGE_META`. Landing has a skip link; `AppShell` and `Login`/legal pages do not. Radix Dialog/Dropdown/Select provide focus trap/restore/Esc; Sidebar closes on Esc with `tabIndex=-1` when off-screen. Toasts via sonner need verification of live region. Settings currency `<Label>` has no `htmlFor`. Recharts SVGs have no text alternative/data table; Landing has one `role="img"` chart label. Contrast not yet computed for tokens (income/expense, muted, placeholder, disabled, focus ring, borders) in light/dark. No `prefers-reduced-motion` audit completed yet (CSS comment suggests a global guard exists). | Medium: WCAG 2.1 AA gaps | Step 7: full axe audit on every page light/dark mobile/desktop, skip link, labels, chart alternatives, toast announcements, contrast tokens, keyboard/focus, reduced motion, automated Playwright accessibility test. |
| 9 | Licences | `LICENSE` is MIT © 2026 Devendra Bhoraniya but `package.json` has no `license` field. Fonts (Plus Jakarta Sans, Inter, JetBrains Mono) are OFL but loaded from Google Fonts and not stored in repo. Icons via `lucide-react` (ISC). Images/favicon/OG are self-made (`public/og-image.*`, `public/icons/*.svg`). `pdfmake` bundles Roboto (Apache-2.0). `xlsx` resolves to 0.18.5 (Apache-2.0, old npm release with known advisories). PocketBase is MIT (`pocketbase/LICENSE.md`). No third-party licence inventory exists. | Medium: missing attribution/licence files, licence metadata mismatch, outdated `xlsx` | Step 8: `docs/THIRD_PARTY_LICENSES.md`, `/licenses` page, self-hosted font licence files, lucide ISC text, `package.json` `"license": "MIT"`, document `xlsx` 0.18.5 situation. |
| 10 | Account creation, consent | Signup form takes full name, email, password only; no Terms/Privacy consent, no 18+ confirmation, no version/timestamp stored. Public signup allowed (`createRule ''`). `role`/`isActive` are sent by the client on signup (server hooks override them anyway). Users update rule allows owner update of any own field (hooks protect `role`/`isActive`). Admin creates users through PocketBase superuser UI/API (no app form). Backup import only replaces financial collections, not the user record or consent. First-login consent gate absent. | High: no binding acceptance or age confirmation | Step 2: additive migration `acceptedTermsVersion`, `acceptedTermsAt`, `ageConfirmed`; unticked signup checkbox + 18+ confirmation; blocking first-login gate when version missing/outdated; store offline acceptance and flush later; existing users see gate once. Step 3: remove unnecessary `role`/`isActive` from signup payload. |

## Storage inventory (source for the Cookie & Storage Policy)

No cookies are set by the app (PocketBase token auth is stored by the JS SDK in `localStorage`).

| Store | Key / name | Purpose | Lifetime |
|-------|------------|---------|----------|
| `localStorage` | `pocketbase_auth` | PocketBase JS SDK auth record + token | Until logout / token clear / browser data cleared |
| `localStorage` | `bb_session` | App session cache (user + token) used for offline restore | Until logout / browser data cleared |
| `localStorage` | `budgetbuddy-theme` | Light/dark/system preference | Persistent until changed or cleared |
| `localStorage` | `bb_storage_notice_dismissed` (added Step 2) | Remembers dismissal of the non-blocking storage notice | Persistent until cleared |
| `localStorage` | `bb_pending_consent` (added Step 2, if needed) | Queues Terms acceptance made offline until it can sync | Until synced or cleared |
| IndexedDB | `budgetbuddy` -> `outbox` | Offline queue of creates/updates/deletes | Until synced or logout; cleared on logout and account deletion |
| IndexedDB | `budgetbuddy` -> `idMap` | Maps temporary offline ids to server ids | Until logout; cleared on logout and account deletion |
| Cache Storage | Workbox precache (hashed assets) | App shell, JS/CSS, fonts, icons for offline use | Until service worker updates/clears |
| Cache Storage | `pocketbase-api` | Last PocketBase API responses (NetworkFirst, max 200 entries, max 24 h) | 24 h or until logout / account deletion |
| Cache Storage | `currency-rates` | Frankfurter exchange-rate responses (max 50 entries, 24 h) | 24 h |
| Cookies | none | - | - |

## Retention & deletion facts

- Active account and financial records: kept until the user deletes their account (Step 3) or the operator deletes them.
- Soft-deleted financial records: `deletedAt` tombstone, hard-deleted by `pb_hooks/purge.js` cron every minute after the ~1 minute undo window. Recurring-instance tombstones remain while their parent transaction exists.
- PocketBase request logs: default settings; Step 3 sets `maxDays = 7`, disables IP logging (`logIP = false`) and auth-id logging (`logAuthId = false`) via migration.
- Encrypted backups: hourly, newest 48 releases (~48 hours). A deleted account can remain inside backups for up to 48 hours until those releases are pruned. Restore on Render recreates the database from the newest backup when disk is empty (so data newer than the last hourly backup can be lost, RPO ~1 h).
- Local device data: cleared on logout (outbox, id map, session, API cache); theme preference stays. Cache Storage precache stays for offline app shell. Account deletion clears all local data.
- Currency rates cache: 24 h.

## Privacy / Terms content requirements derived from the audit

- Operator identity, contact email, country, postal address, grievance contact and governing law are unknown -> single config `src/config/legal.ts` with marked placeholders; build warns when placeholders remain.
- Privacy Policy must state: what is collected and why, legal bases (contract, legitimate interests, consent where applicable), storage locations (Render backend, frontend host, private GitHub backups), retention incl. 48 h backups, third parties and what each receives (final list in Step 4), user rights (access/export, correction, deletion, withdraw consent, complaint), 18+ / no knowing collection from children, actual security measures (TLS, password hashing, owner-only PocketBase rules, admin guard, rate limits, encrypted backups), honest note that the server operator/superuser technically can access the database and backups even though the app admin role cannot see other users' financial data, contact, version and last-updated date.
- Terms must state: acceptable use, account rules (one account per person, accurate info, keep credentials safe, 18+), no financial advice, user responsible for accuracy, best-effort hobby-scale availability, downtime and data-loss risk (keep own exports/backups), liability limits, termination, changes, governing law placeholder, and "Free service, no payments, no refunds".
- Cookie & Storage Policy must reproduce the storage inventory table with purpose + lifetime and state all items are strictly necessary/functional, no analytics or advertising.

## Claims audit (claims found vs reality)

| Location | Current claim | Reality | Planned fix |
|----------|---------------|---------|-------------|
| Landing hero | "your data stays on a server you own" | Data lives on the operator's Render backend and encrypted GitHub backups | Rewrite honestly (Step 5) |
| Landing privacy | "Self-hosted on your own server — you control the machine and the data" | Only true if the user actually self-hosts; documented setup uses Render + GitHub | Rewrite as conditional/hosted disclosure |
| Landing privacy | "No third-party scripts or cookies" | Google Fonts CSS/woff2 requests are third-party | Self-host fonts (Step 4); rewrite to "no cookies, no analytics" |
| Landing privacy | "No mandatory cloud sync — self-host only" | App requires a configured PocketBase backend; offline changes sync to it | Rewrite |
| Landing hero/footer/CTA | "No tracking" / "Self-hosted" / "No tracking, analytics, or telemetry" | No analytics/tracking; self-hosted only if operator chooses to run own backend | Keep no-tracking claim after font fix; qualify self-host wording |
| Landing privacy | "Admins ... cannot view or export anyone else's data" | True for PocketBase admin role via owner-only rules; superuser/DB operator can | Keep + add honest operator-access note |
| Landing CTA | "Self-host the backend on Render's free tier, or run everything on your own machine" | Accurate; mention free, no hidden fees | Keep, add free/no hidden fees |
| README | "Max ~20" users | Capacity estimate, not enforced | Phrase as guidance, not a measured fact |
| README | "Every user's financial data stays completely private" | Not absolute: operator/superuser, hosts, backups | Rewrite |
| index.html meta / README | "self-hosted personal finance" | Refers to self-hostable app | Qualify to "self-hostable" / "with a server you control or the operator's" |

## Step 2 form-gap review (consent and notice coverage)

| Form / surface | Finding | Action |
|----------------|---------|--------|
| Signup (Login page) | Collected name, email, password only; no consent or age check | Fixed in Step 2: unticked "I agree to the Terms of Service and Privacy Policy" + "I am 18 or older" checkboxes, stored via `acceptedTermsVersion`/`acceptedTermsAt`/`ageConfirmed` |
| Sign-in | No consent collected (correct: acceptance happens at signup or via the first-login gate) | None needed |
| First login (existing accounts) | No acceptance recorded anywhere | Fixed in Step 2: blocking gate until both unticked checkboxes are confirmed; offline acceptance is queued and flushed on reconnect |
| Admin page (in-app) | No create-user form exists — only user list and password reset. Users can only be created through the PocketBase superuser UI (operator tool) | No in-app gap. Admin-created accounts hit the first-login consent gate by design |
| Backup import | Destructive replace; uses `window.confirm` with ambiguous OK/Cancel | No consent gap (import never touches profile or consent fields). `window.confirm` replaced with a proper dialog in Step 5 |
| Backup export / Export page | Read-only downloads of the user's own data | No consent needed; linked from Privacy Policy as the access/portability route (Step 3) |

## Other audit notes

- `src/components/overlays/error-boundary.tsx` logs the raw error/errorInfo with `console.error`; may include user data in console only (no remote reporting). Step 3 removes/quiets it.
- Signup sends `role`/`isActive`; hooks force safe values, but client should not send them (Step 3 minimisation).
- Schema contains unused fields `transactions.exchangeRate`, `transactions.convertedAmount`, `budgets.categoryLimit`; removing columns is a breaking migration and not required for compliance, so they are documented here and left untouched (no data is collected into them by the app). Verify no service writes them.
- Admin user list sees email, name, role, isActive, created (PocketBase default fields + users list rule). Not financial data. Privacy Policy discloses account-level admin visibility.
- Backup import only accepts the five financial collections; consent fields and profile are not overwritten.
- `window.confirm` usages: `src/pages/Backup.tsx`, `src/utils/logout.ts`.
- Deleted `public/_headers` is a working-tree deployment change; CSP is generated by `vite.config.ts` (Step 4 updates it there).
- No lint script exists in `package.json`; verification runs typecheck/build, unit tests and Playwright.

## Third-party list (updated in Step 4)

| Party | Data received | Purpose | Status |
|-------|---------------|---------|--------|
| Render | All account and financial data, backups during restore | Backend hosting (PocketBase) | Kept |
| Cloudflare Pages / Netlify | Standard HTTP request metadata (IP, UA) | Static frontend hosting | Kept |
| GitHub (Actions + private backup repo) | Encrypted database backups; plaintext backup briefly on runner | Hourly encrypted backups | Kept + disclosed |
| Frankfurter (`api.frankfurter.app`) | Currency codes only — the request is `GET /latest?from=EUR`; no user data, no API key (verified in `src/lib/currency.ts`) | Exchange rates | Kept + disclosed (Step 4 confirmed) |
| Google Fonts | IP, UA, referrer via CSS/font requests | Web fonts | Removed (Step 4 done): all three families (Plus Jakarta Sans, Inter, JetBrains Mono) self-hosted from `public/fonts/` under the SIL OFL 1.1 (licence files in `public/fonts/licenses/`); Google Fonts links removed from `index.html`; CSP `style-src`/`font-src` no longer allow any external origin; verified zero requests to fonts.googleapis.com / fonts.gstatic.com |
| UptimeRobot / cron-job.org (optional) | Health-check pings to `/api/health` | Keep-alive | Documented |
