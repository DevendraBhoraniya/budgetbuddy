# UI_NOTES.md

Observations noticed while working on UI tasks but intentionally NOT fixed (out of task scope).

## Task 1
- `Categories.tsx:29` used `text-display-md`, which was never defined → **resolved in Task 2** (swapped to `text-h1`).
- `text-body-lg` was added to the tailwind-merge font-size group alongside the classes Task 1 listed, because it is a defined project font-size token with the same stripping bug. Say if you want it removed.

## Task 2
- Alpha modifiers (`/20`, `/50`) DO work for colors defined in `tailwind.config.js` — verified `border-primary/20`, `border-accent/20`, `bg-muted/50` render with correct rgba. The audit's "opacity modifier doesn't work" claim was wrong; the real cause was undefined CSS variables or base names missing from config.
- Dead classes whose base name is not a config color (class is never generated, so the style silently does nothing):
  - `border-error/20`, `border-error/30`, `hover:text-error/80`, `bg-error-light/20` — config has `destructive`, not `error` (`Settings.tsx:113-114`, `Dashboard.tsx:173`, `Backup.tsx:64`, `BalanceCard.tsx:36`, `budget-progress.tsx:25`, `transaction-table.tsx:64`).
  - `bg-warning-light/20`, `bg-success-light/20` — `warning-light`/`success-light` are index.css utilities, not config colors (`budget-progress.tsx:25`, `goal-card.tsx:65`).
  - `.card-hover` `hover:border-light-300` and `.badge-neutral` `bg-light-200 text-light-700` — `light` is not a config color (`index.css:537,593`); both classes appear unused in tsx.
- Dark mode is still unreachable: `.dark` tokens exist (and now re-resolve correctly), but nothing ever adds the `.dark` class, while `Toaster theme="system"` can go dark over a light app.
- Config `secondary`/`accent` now agree with index.css (`--secondary`/`--accent`). Side effect: `.btn-secondary` (sonner toast action button) now inlines navy `--secondary` with white text instead of the old light-gray surface + broken foreground — this matches the intent of the standalone `.bg-secondary` utility.
- Task 2 ran `tsc` + `build` only (per task rules); the Playwright suite was not re-run — color-only changes, low risk, but not proven against the suite.

## Task 6
- `src/components/ui/switch.tsx` Root still carries `peer-focus-visible:*` and `peer-aria-disabled:*` classes — same defect family as the removed `peer-checked:*`: they compile to `.peer:... ~ .x` selectors that can never match the Root itself, so the switch has no visible focus ring and no disabled styling. Fix would be `focus-visible:*` / `aria-disabled:*` directly on Root (or `peer-*` on the Thumb). Not touched — outside Task 6's named scope.

## Task 11
- "Icons already imported in that file" read strictly would allow only the 10 icons sidebar.tsx already imported, which has no sensible mapping for Categories/Analytics/Export/Backup (e.g. ShieldCheck or LogOut). Interpreted instead as "source icons from the same `@/components/ui/icon` module the file already imports from" and added 4 named imports (Table, TrendingUp, Download, Cloud). Say if you want them picked only from the original 10.

## Task 12
- Profile menu item **removed** (not guessed): no `/profile` route exists in App.tsx; profile editing lives in the Profile card inside `Settings.tsx`. If a profile page is ever added, re-add the item with `onClick={() => navigate('/profile')}`.
- Refresh keeps `window.location.reload()` on purpose: the data hooks (`useTransactions`, `useBudgets`, etc.) do expose `refresh()`, but each is called only inside its consuming page — TopBar has no access to the current page's hook instances, and there is no shared refetch context. The only app-wide event bus is `budgetbuddy:outbox-change` (sync status), which pages don't listen to. Wiring a real refetch would mean inventing new data-fetching plumbing (context or event + listeners in every page), which the task forbade. Candidate design if wanted later: a tiny "refresh bus" event each page's effect subscribes to, dispatched by the Refresh button.
- Task 11 and 12 each ran `tsc` + `build` + targeted browser checks; the 25-test Playwright suite has not been re-run since Task 1 (sidebar/top-bar are covered by it — worth one full run soon).

## Task 15
- `ChartPanel`'s `title` prop is now unused (the inner header is gone) but kept in the interface so `Dashboard.tsx` and `Analytics.tsx` didn't have to change — both pass `title=""` anyway. Removable in a later task along with the two `title=""` attributes.

## Task 16 / 17 observations
- `CategoryRow.tsx` still uses raw `<td className="px-4 py-3">` cells under the shared `TableHeader` (same padding mismatch Task 17 fixed for `BillReminderRow`). Not in scope either time — a one-file follow-up would convert it to `TableCell` like the Bills row.
- `dropdown-menu.tsx:147` also still uses raw `text-xs` (`text-xs tracking-widest` on the shortcut hint) — same token-system nit as Task 19b, but the task named only sync-status.

## Task 20
- `WifiOff` is imported and re-exported by `icon.tsx` but no file in `src/` imports it — exported-but-never-consumed. Left in place because it *is* referenced in-file (its export statement), per the task's "only remove if genuinely unreferenced in that file" rule. Safe to delete from both the import and export lists if you want a leaner icon module.
- No ESLint config and `tsconfig` has no `noUnusedLocals`, so nothing in the repo actually flags these — the removals were driven by manual text search.

## Dashboard cards + contrast pass (direct requests)
- Dashboard now shows **only** BalanceCard where the 5-card row was; the 4 StatCards (Income/Expense/Net Flow/Savings Rate this month) are gone, so month-scoped totals are no longer visible anywhere — BalanceCard's tiles show all-time income/expense instead. If monthly numbers are wanted back, they were: `<StatCard title="Income this month" value={totals.income} …>` etc. (StatCard component itself is untouched and still used by Analytics).
- The savings pill inside BalanceCard computes from BalanceCard's own income/expense props (all-time), matching the old savings-bar thresholds (≥20 Healthy, ≥10 Building, else Low).
- **Dark mode is unreachable**: `.dark { … }` exists in index.css (~line 175) and `dark:` variants exist in badge.tsx, but no JS ever sets the class (no theme toggle anywhere in src/). The contrast pass is therefore light-mode only; if dark mode is ever wired up, re-run the audit — bare `text-error` (kept on ~15 message/button sites, relies on the light `--error` value) and other base tokens will need their own dark pass.
- Contrast rule of thumb applied: **paired/status data text** (amounts, trends, sync states, tile labels) uses `-foreground` tokens; **plain error messages and destructive actions** keep `text-error` (darkened to 47%) / use white-on-red. `--error` 50→47% also shifts `bg-error`/`border-error`/progress-bar fills slightly darker — imperceptible, but it's a token-level change, not just text.
- The first audit run did not flag BalanceCard's tile labels (text-success on success-light ≈2.2:1) even though they were failing; the second, wider run (added `[role=dialog]`/`[role=menu]` scopes + the 404 page) reported 0 after fixes, but the earlier miss is unexplained — if new color work is added, prefer spot-checking computed ratios over trusting one run.
- **Audit tooling trap (found via the user's screenshot)**: both earlier contrast audits listed `/` as the "Dashboard" URL — `/` is not a route, it renders NotFound (Task 19a), so the real `/dashboard` (with BalanceCard) was **never audited**; the giveaway was a `"404"` h1 appearing in the first run's Dashboard results. The fixed audit (FIXES_LOG #76) uses `/dashboard` and asserts each page's `main h1` matches an expected heading before auditing — a mismatch prints `!! ROUTE MISMATCH` and skips. Any future page list must use real routes (`/dashboard`, not `/`) and keep the h1 guard.

## Audit 2 incidental finding (not fixed, outside listed scope)
- PocketBase 0.40.6 returned HTTP 400 for `sort=-created` on transaction queries during item 15 API verification (schema fields like `-date` sort fine). Transaction queries were switched to `sort: '-date'`, but `src/pages/Admin.tsx` (users list) and `src/services/backup.service.ts` (backup export) still request `sort: '-created'` and may fail at runtime; not changed because those are not part of the audit items.
