# Third-Party Licenses

BudgetBuddy is released under the **MIT License** (see `LICENSE`, © 2026 Devendra Bhoraniya).
This document lists the third-party assets and dependencies it uses, their licenses, and where the
full licence texts live. A user-facing summary is also served at `/licenses`.

## Project licence

- **BudgetBuddy** — MIT — `LICENSE` (repository root). `package.json` declares `"license": "MIT"`.

## Self-hosted web fonts (SIL Open Font License 1.1)

Fonts are downloaded into `public/fonts/` and served from this site (no Google Fonts requests).
Licence texts: `public/fonts/licenses/`.

| Font | Weights | Licence | Source |
|------|---------|---------|--------|
| Plus Jakarta Sans | 400, 500, 600 | OFL-1.1 | `public/fonts/licenses/OFL-plus-jakarta-sans.txt` — github.com/tokotype/PlusJakartaSans |
| Inter | 400, 500, 600 | OFL-1.1 | `public/fonts/licenses/OFL-inter.txt` — github.com/rsms/inter |
| JetBrains Mono | 400, 500 | OFL-1.1 | `public/fonts/licenses/OFL-jetbrains-mono.txt` — github.com/JetBrains/JetBrainsMono |

## Icons

- **lucide-react** — ISC — `node_modules/lucide-react/LICENSE`. Icon set used via the `lucide-react` package.

## Images and favicons

- App icons (`public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`), favicons
  (`public/favicon.ico`, `favicon.svg`), Apple touch icon (`public/apple-touch-icon.png`), logo
  (`public/logo.svg`), OG image (`public/og-image.png`) and the manifest are **self-made** for this project.
  No third-party licence applies.

## Backend

- **PocketBase** — MIT — `pocketbase/LICENSE.md`. The self-hosted backend/database (served separately
  from the frontend bundle).

## Production npm dependencies

Licences read from each package's `package.json` at the installed version.

| Package | Version | Licence |
|---------|---------|---------|
| react / react-dom | 18.3.1 | MIT |
| @tanstack/react-query | 5.108.7 | MIT |
| @radix-ui/react-dialog, -dropdown-menu, -select, -separator, -switch | 1.x / 2.x | MIT |
| @hookform/resolvers | 3.10.0 | MIT |
| react-hook-form | 7.93.0 | MIT |
| zod | 3.25.76 | MIT |
| recharts | 2.15.4 | MIT |
| sonner | 2.0.8 | MIT |
| idb | 8.0.4 | ISC |
| lucide-react | 1.94.0 | ISC |
| clsx | 2.1.1 | MIT |
| tailwind-merge | 3.7.3 | MIT |
| class-variance-authority | 0.7.1 | **Apache-2.0** |
| pdfmake | 0.3.16 | MIT |
| pocketbase (JS SDK) | 0.29.0 | MIT |
| **xlsx** | **0.18.5** | **Apache-2.0** (see note below) |

Notable transitive dependencies inherit the licences above: Radix UI primitives (MIT), d3 modules
used by recharts (ISC), `@babel/runtime` (MIT), and the `d3-*`/`victory-vendor` helpers (MIT/ISC).

### `xlsx` (SheetJS Community Edition) — version and licence note

- `xlsx@0.18.5` is the **last version published to the public npm registry**. SheetJS now distributes
  newer releases (0.20.x+) from its own CDN/registry (`https://cdn.sheetjs.com/xlsx-${next}/xlsx-${next}.tgz`),
  not npm, so `npm` cannot surface or install them.
- Licence: **Apache-2.0** (Community Edition).
- **Known advisories against 0.18.5:** Prototype Pollution and a Regular Expression Denial of Service
  (ReDoS) — both reported for versions at or below 0.18.5. `npm audit` flags them.
- **Recommendation:** the app uses `xlsx` only for client-side Excel export. Either (a) upgrade to the
  SheetJS CDN build (0.20.x) which fixes these advisories, or (b) replace the export with a maintained
  alternative. This is tracked as a maintenance item, not a licence blocker (Apache-2.0 is compatible
  with the project's MIT licence).

### `pdfmake` bundled fonts

- `pdfmake` bundles the **Roboto** typeface (Apache-2.0) and its `vfs_fonts` for PDF generation.
  Apache-2.0 is compatible with MIT. These fonts are embedded in the PDF output, not served as web fonts.

## Development-only dependencies (not shipped to users)

| Package | Licence |
|---------|---------|
| typescript | Apache-2.0 |
| vite / vite-plugin-pwa / @vitejs/plugin-react | MIT |
| vitest | MIT |
| tailwindcss / postcss / autoprefixer | MIT |
| @playwright/test | Apache-2.0 |
| @axe-core/playwright | MPL-2.0 |
| @types/* | MIT |

These are build/test tools and are not included in the production bundle.

## Compatibility summary

All licences (MIT, ISC, Apache-2.0, OFL-1.1, MPL-2.0 for dev tooling) are **permissive and compatible**
with the project's MIT licence. No copyleft (e.g. GPL/AGPL) code is bundled into the distributed app.
The MPL-2.0 dependency (`@axe-core/playwright`) is a development-only test tool and is not shipped.
