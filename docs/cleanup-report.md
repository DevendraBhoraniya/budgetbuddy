# Cleanup report

Date: 2026-12-28. Scope: unused files, assets, obsolete docs and unused dependencies, checked with
`npx knip`, `npx depcheck`, `rg` and `git ls-files`. No runtime behaviour, data logic, routes or
PocketBase code was changed. One commit; revert it to restore every deleted file below.

## Deleted files

### Obsolete hand-off docs (tracked)

| File | Reason |
| --- | --- |
| `UI_NOTES.md` | Scratch notes from earlier UI tasks; superseded by `DESIGN.md` and `docs/design-contrast.md`. |
| `UI_UPGRADE_GUIDE.md` | Old UI upgrade brief; its direction was rolled into `DESIGN.md`. |
| `FIXES_LOG.md` | Internal phase-by-phase audit work log; no code, build or runtime references. |
| `PROJECT_PLAN.md` | Initial planning document; superseded by `README.md`, `DESIGN.md` and `deploy/`. |

`README.md`'s folder tree no longer lists `FIXES_LOG.md` / `PROJECT_PLAN.md`; the one
`UI_UPGRADE_GUIDE` comment in `src/index.css` was rewritten without the file reference.

### Old design-review screenshots (tracked, 4.35 MB)

All 54 PNGs are pre-redesign review captures, unreferenced anywhere, superseded by the curated
`docs/design/before/` and `docs/design/after/` sets.

| File | Reason |
| --- | --- |
| `design-review/REPORT.md` | Report that accompanied the obsolete review screenshots. |
| `design-review/dashboard-full-{desktop,mobile,tablet}-{dark,light}.png` (6) | Old dashboard review screenshot. |
| `design-review/landing-{cta,features,footer,full,hero,offline,privacy,theme-demo}-{desktop,mobile,tablet}-{dark,light}.png` (48) | Old landing review screenshot. |

### Unused JetBrains Mono font files (tracked, 129 KB)

The mono token is now a system stack (`--font-mono`), so no CSS or component loads JetBrains Mono.
The 24 `@font-face` blocks were removed from `src/fonts.css`, and the font row in
`docs/THIRD_PARTY_LICENSES.md` plus the `/licenses` page text were updated.

| File | Reason |
| --- | --- |
| `public/fonts/jetbrains-mono-400-{cyrillic-ext,cyrillic,greek,latin-ext,latin,vietnamese}.woff2` (6) | Weight 400 files never requested. |
| `public/fonts/jetbrains-mono-500-{cyrillic-ext,cyrillic,greek,latin-ext,latin,vietnamese}.woff2` (6) | Weight 500 files never requested. |
| `public/fonts/licenses/OFL-jetbrains-mono.txt` | Licence text for the removed font. |

### Local-only artifacts (untracked, not committed)

| File | Reason |
| --- | --- |
| `brand-check.tmp.mjs`, `logo-preview.tmp.mjs`, `pwa-check.tmp.mjs`, `pwa-install.tmp.mjs`, `shot.tmp.mjs` | Temporary inspection/screenshot scripts from this work. |
| `.project-map.md` | Gitignored local agent map; not part of the product. |
| `playwright-report/`, `test-results/` | Gitignored Playwright output, regenerated on each run. |
| `design-review/` | Removed from disk and index (see above). |

## Kept on purpose

- `pocketbase/pb_migrations/`, `pocketbase/pb_hooks/` — runtime schema and hooks; knip reports
  them as unused only because it does not scan the PocketBase runtime.
- `scripts/check-contrast.mjs`, `scripts/generate-brand-assets.mjs`, `scripts/pb-diagnose.mjs` —
  standalone maintenance scripts referenced by `DESIGN.md` / `README.md`.
- `tests/`, `.github/`, `deploy/`, `AGENTS.md`, `README.md`, `LICENSE`, `docs/` — protected by the
  task rules (tests, CI, deployment, legal/audit records).
- `.agents/`, `opencode.json`, `skills-lock.json` — agent tooling configuration, not shipped.
- `src/components/ui/*` subcomponents and icon re-exports flagged by knip as unused exports
  (31 exports + 13 `*Props` types) — small library-style primitives kept as their existing API;
  unused exports are tree-shaken out of the production bundle, so removing them has no user benefit.
- `autoprefixer`, `postcss`, `tailwindcss` — `npx depcheck` flags these as unused, but they are
  loaded through `postcss.config.js` by Vite; removing them breaks the build.

## Dependencies

`npx knip` reports no unused dependencies and no unlisted dependencies. `npx depcheck` reports
only the three PostCSS false positives above. **No npm package was added or removed**;
`package.json` and `package-lock.json` are unchanged.

## Verification after cleanup

- `npx tsc --noEmit` — clean.
- `npm test -- --run` — 18 files, 94 tests passed.
- `npm run build` — clean (only the expected 6 legal-placeholder warnings); JetBrains files gone
  from `dist/` and from the service-worker precache.
- `npx playwright test tests/accessibility.spec.ts` — 12 passed.
