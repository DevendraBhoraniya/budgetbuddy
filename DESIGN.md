# BudgetBuddy Design System

BudgetBuddy's visual identity is **the ledger**: warm paper surfaces, deep evergreen ink, and a single brass accent.
It is intentionally quiet. Finance tools need to feel legible and trustworthy, not gamified. Colour, shadow and
radius are spent carefully; hierarchy comes from type, spacing and alignment.

All tokens live in one place: `src/index.css` (`:root` for light, `.dark` for dark). Tailwind reads them through
`tailwind.config.js`. Components must use these tokens — no hard-coded hex values, no Tailwind palette classes
(`purple-500`, `slate-200`, …).

## Palette

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--background` | `#f8f6f1` | `#0f1514` | App canvas (warm paper / deep ink) |
| `--surface` | `#fefdfb` | `#161d1c` | Cards, panels, sidebar |
| `--surface-raised` | `#ffffff` | `#1d2524` | Menus, dialogs, popovers |
| `--surface-hover` | `#eeeae2` | `#252d2c` | Hover rows, muted blocks |
| `--border` | `#837667` | `#667f79` | 1px hairlines (≥3:1 on surfaces) |
| `--foreground` | `#152320` | `#f3efe8` | Primary text |
| `--muted-foreground` | `#635c54` | `#a6b5b0` | Secondary text, labels, placeholders, chart ticks |
| `--subtle-foreground` | `#746b63` | `#94a49e` | Tertiary text |
| `--primary` | `#145c4e` | `#5fc4a9` | Brand (evergreen light / verdigris dark) |
| `--primary-hover` | `#0d453a` | `#7fd2bc` | Brand hover |
| `--primary-light` | `#ddeee9` | `#203732` | Soft brand tint (active nav, badges) |
| `--primary-foreground` | `#fdfbf7` | `#071d1a` | Text on brand fills |
| `--on-primary-light` | `#104c41` | `#aee0d3` | Text on brand tint |
| `--brand-panel` | `#0c4037` | `#15322c` | Deep evergreen feature panel |
| `--brand-panel-foreground` | `#f7f4ed` | `#f5f2ea` | Text on feature panel |
| `--display-accent` | `#915018` | `#eaad53` | Brass words in large headlines only |
| `--link` | `#12594c` | `#86d5c0` | Inline links (always underlined) |
| `--ring` | `#145c4e` | `#57c7a9` | Focus ring |
| `--secondary` | `#3f504d` | `#aec2bd` | Secondary button fill |
| `--secondary-light` | `#e1eae7` | `#293835` | Secondary tint |
| `--accent` | `#915618` | `#e79f40` | Brass accent button / badge |
| `--accent-hover` | `#814813` | `#eeb663` | Accent hover |
| `--accent-light` | `#f6e9d0` | `#3c3120` | Brass tint |

### Semantic colours

| Token | Light | Dark | Meaning |
| --- | --- | --- | --- |
| `--success` | `#1c784a` | `#4ebc7d` | Income, positive state, icons |
| `--success-light` / `--success-foreground` | `#d7efe1` / `#105133` | `#1b3729` / `#a3e0be` | Success tint and text |
| `--warning` | `#ae6709` | `#efac39` | Warning, bills due, offline |
| `--warning-light` / `--warning-foreground` | `#faebc6` / `#65380b` | `#372c1a` / `#f4d69a` | Warning banner |
| `--error` | `#ab3321` | `#e06552` | Expense, errors, destructive |
| `--error-light` / `--error-foreground` | `#f7ddd9` / `#712014` | `#3b201c` / `#f4baaf` | Error tint and text |
| `--info` | `#19629a` | `#55aae7` | Informational |
| `--info-light` / `--info-foreground` | `#d9eaf7` / `#103860` | `#1b2c3c` / `#b0d3f2` | Info tint and text |

**Income and expense are never colour-only.** Amounts carry `+`/`-`, rows pair colour with a sign or arrow, and
charts have labels plus an accessible data table. Colour-blind users get the same information.

### Chart palette

Okabe–Ito-inspired hues, ordered so adjacent series stay distinct for common colour-vision deficiencies and all
clear 3:1 against `--surface` in both themes.

| Token | Light | Dark |
| --- | --- | --- |
| `--chart-1` | `#04649f` | `#53b0ea` |
| `--chart-2` | `#a35c0a` | `#f0a542` |
| `--chart-3` | `#07836a` | `#39c6aa` |
| `--chart-4` | `#9b3b6b` | `#da81ad` |
| `--chart-5` | `#b13d0b` | `#eb7847` |
| `--chart-6` | `#1a7193` | `#55bee7` |
| `--chart-7` | `#84680b` | `#ddb73c` |
| `--chart-8` | `#4b358d` | `#a792e8` |

Income/expense charts use `--success` and `--error` lines with 10% fills and labels/legend text in
`--muted-foreground`. Exposed to Tailwind as `chart-1` … `chart-8`.

## Brand mark and assets

The mark is an **open ledger with a brass bookmark**: two cream pages on an evergreen rounded tile (14/64 radius),
with one brass ribbon. It is hand-written as plain geometry (`src/components/brand/logo.tsx` for the app,
`public/logo.svg` for the horizontal lockup with the wordmark outlined in Plus Jakarta Sans 600).

| Asset | Path | Notes |
| --- | --- | --- |
| App mark / lockup | `src/components/brand/logo.tsx` | `LogoMark` (decorative, inherits `--brand-mark-*` tokens) and `Logo` |
| Horizontal logo | `public/logo.svg` | 292×64, outlined wordmark, wordmark swaps ink/cream via `prefers-color-scheme` |
| Favicon | `public/favicon.svg`, `public/favicon.ico` | SVG 64-grid with icon-sized PNG frames 16/32/48 in the ICO |
| Apple touch icon | `public/apple-touch-icon.png` | 180×180, full-bleed evergreen, glyph centred |
| PWA icons | `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | "any" icons use the rounded tile; maskable uses full-bleed background + glyph at 86% |
| Open Graph | `public/og-image.png` | 1200×630, typographic card |

Mark colours are fixed in both themes: `--brand-mark-tile` `#145c4e`, `--brand-mark-page` `#fdfbf7`,
`--brand-mark-ribbon` `#e79f40`. The favourite icon lightens its tile to `#1f7d6a` under
`prefers-color-scheme: dark` so it stays visible on dark tab strips. Regenerate all raster assets with
`node scripts/generate-brand-assets.mjs`.

## Typography

Two hosted families, plus system monospace for micro-labels only (no third web font is downloaded).

- **Display — Plus Jakarta Sans** (600): page titles, hero, `CardTitle`, section headings, large figures.
- **Text — Inter** (400/500/600): body copy, labels, buttons, tables.
- **Mono — system `ui-monospace`**: index kickers, demo timestamps, code. Amounts use Inter with
  `font-variant-numeric: tabular-nums slashed-zero` (`.text-mono`) so columns align.

| Class | Size | Use |
| --- | --- | --- |
| `.text-display` | `clamp(2.5rem, 5vw, 4rem)` / 600 / -0.03em | Landing hero |
| `.text-h1` | `clamp(1.75rem, 3.2vw, 2.375rem)` / 600 | Page title, section heading |
| `.text-h2` | `clamp(1.25rem, 2.2vw, 1.5rem)` / 600 | Hero balance, login title |
| `.text-h3` | `1.0625rem` / 600 | Card titles, sub-sections |
| `.text-body-lg` | `1.125rem` / 1.65 | Lead paragraphs |
| `.text-body` | `1rem` / 1.5 | Default body |
| `.text-body-sm` | `0.875rem` / 1.5 | Controls, dense rows |
| `.text-caption` | `0.75rem` / 500 / 0.01em | Labels, metadata |

## Spacing, radius and elevation

- **Spacing**: 4px base (`--space-1` … `--space-12`). Page padding `p-4` (`lg:p-6`), card padding `p-5`/`p-6`,
  stacks `space-y-6`, grids `gap-4`/`gap-6`. Keep to the scale.
- **Radius**: `sm 4px`, `md 6px` (buttons, inputs, badges), `lg 8px` (inner tiles), `xl 12px` (cards, dialogs,
  landing artefacts), `full` (progress bars, avatars, icon buttons).
- **Elevation**: cards are flat — `--surface` + 1px `--border`, no shadow. `--shadow-lg`/`--shadow-xl` are reserved
  for floating layers (menus, dialogs, the landing preview). Hover on interactive cards changes the border to
  brand at 55%, not the shadow.

## Component rules

- **Card**: `bg-surface border border-border rounded-xl`, no shadow. Header `px-5 py-4`, content `px-5 py-4`,
  titles use `.text-h3`.
- **Buttons**: flat fills, no shadow; primary = `--primary`/`--primary-foreground`; secondary = slate fill;
  accent = brass (reserved for the strongest CTA); outline = transparent + border; ghost = text only. Height
  40px default, 48px large; 2px focus ring with 2px offset on `--background`.
- **Inputs**: `--background` field on `--surface` cards, 1px `--border`, 6px radius, placeholder in
  `--muted-foreground`. Focus: ring token, no heavy glow.
- **Badges**: 6px radius (not pills), `text-caption`, tint tokens.
- **Links**: `.text-link` is underlined in every state (never colour alone).
- **Charts**: 2px lines, 10% fills, `--muted-foreground` ticks, grid in `--border`, aria-hidden SVG paired with an
  `sr-only` data table. Never rely on colour alone for income vs expense.
- **Motion**: 150/200/300ms with `cubic-bezier(0.22, 1, 0.36, 1)`; transform/opacity only; everything collapses
  under `prefers-reduced-motion: reduce`.
- **Theme**: `class="dark"` on `<html>`, preference in `localStorage['budgetbuddy-theme']` (`light`/`dark`/`system`),
  defaults to `prefers-color-scheme`. `<meta name="theme-color">` is `#f8f6f1` (light) / `#0f1514` (dark); manifest
  `theme_color` `#145c4e`, `background_color` `#f8f6f1`.

## Do / don't

**Do**

- Use tokens; if a new colour is needed, add a token in both themes and a contrast pair in
  `scripts/check-contrast.mjs`.
- Keep one brand colour (evergreen) and one accent (brass) per view; brass is for calls to action and headline
  emphasis, not decoration.
- Put numbers in tabular figures and align them; keep copy short and literal.
- Give every interactive element a visible focus ring and a text label (icon-only buttons need `aria-label`).

**Don't**

- No gradients, glows, blobs, glassmorphism, neon, or decorative illustrations.
- No emoji as UI icons (use `lucide-react`).
- No third colour family, no pure black/white text, no hard-coded `#hex` in components. (Exception: PDF export in
  `export.service.ts` and the default category swatch need literal hex because PDF/canvas cannot read CSS variables;
  keep them equal to the tokens above.)
- No shadow on every card; no identical oversized pill radius everywhere.
- No vague marketing copy ("Supercharge your finances") or fake social proof.
- Do not remove the `+`/`-` signs or labels that make income/expense readable without colour.

## Contrast verification

Run `node scripts/check-contrast.mjs` (writes `docs/design-contrast.md`). It parses the tokens from
`src/index.css` and checks WCAG 2.1 AA in both themes: 4.5:1 for text, muted text, placeholders, links, button
labels and semantic text; 3:1 for large text, icons, borders, focus rings and chart series.

Current result: **all checks pass** in light and dark (including brand buttons, muted text on background/surface/hover,
accent badge on tint, borders on hover rows, focus rings, all 8 chart series, income/expense lines). Disabled
controls at 50% opacity are measured and reported as exempt under WCAG 1.4.3 (inactive controls); they never carry
information on their own. Full table: `docs/design-contrast.md`.
