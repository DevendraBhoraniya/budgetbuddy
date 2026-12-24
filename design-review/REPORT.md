# BudgetBuddy — Landing Page Design Review Handoff

Rendered screenshots of the current landing page (plus the live app Dashboard for comparison), captured with Playwright against the local dev build. Widths: desktop 1440, tablet 768, mobile 375. Themes: light and dark.

**File naming:** `landing-full-{width}-{theme}.png` (whole page) · `landing-{section}-{width}-{theme}.png` (hero, features, offline, privacy, theme-demo, cta, footer) · `dashboard-full-{width}-{theme}.png` (live app). 54 images total in this folder.

## Project summary

BudgetBuddy is a self-hosted personal finance tracker (income/expense logging, monthly budgets, savings goals, bill reminders, recurring transactions, multi-currency, CSV/Excel export and JSON backup) aimed at a small household-scale user base of roughly 20 people, with row-level privacy between accounts. The stack is React + TypeScript + Vite on the frontend and PocketBase (single-binary backend with auth and SQLite) behind it, packaged as an installable PWA with offline-first sync. Security and correctness audits have been completed and the app is close to deploy-ready; remaining work is deployment (free-tier hosting) rather than feature development.

## Landing page summary

The page runs: sticky header (logo, Features/Offline/Privacy anchors, theme toggle, Sign in, Get started) → hero (headline, two CTAs, and a code-built dashboard preview) → feature grid (nine cards covering transactions, budgets, goals, bills, recurring, multi-currency, export, backup, offline) → offline explainer (three-step sync story beside a phone-style demo card) → privacy section (isolation claims plus a "what we don't do" card) → interactive dark-mode demo (a live theme toggle over a dashboard snippet) → solid navy CTA block → footer with anchor links. All CTAs and Sign in links are wired to the real `/login` route; section links scroll to in-page anchors; there are no dead placeholder links, forms, or external destinations.

## What's working

- **One token system everywhere.** The navy ramp, type scale, radii, and tabular mono figures on the landing page match the signed-in app exactly — compare `landing-hero-desktop-light.png` with `dashboard-full-desktop-light.png`.
- **Honest claims.** No logos, metrics, testimonials, or star ratings anywhere; every feature named on the page ships today, and the privacy claims match the server's owner-only rules.
- **Dark mode is complete, not cosmetic.** Every section has a dark counterpart and the header toggle re-themes the whole page instantly — see any `*-dark.png` pair.
- **Product-first hero.** The preview is built from the real UI language with plausible dated amounts rather than stock imagery or lorem ipsum, and it stays legible at tablet width (`landing-hero-tablet-light.png`).
- **Responsive behaviour is orderly.** Sections stack in reading order and the feature grid reflows without overlap at tablet and mobile widths (`landing-full-mobile-light.png`).

## What needs design attention

- **Hero, dark mode:** the accent-coloured headline words ("one ledger") nearly disappear against the dark background; in light mode the accent is the same navy as the rest of the headline, so the emphasis doesn't read either way. → `landing-hero-desktop-dark.png`, `landing-hero-desktop-light.png`
- **Header, mobile:** below 768px the header collapses to the logo alone — no nav links, no Sign in, no menu button; the only entry points are the hero buttons further down. → `landing-hero-mobile-light.png`
- **Hero preview, mobile:** the three money figures (Income / Expense / Net flow) sit almost touching, and the two bottom cards' captions wrap to four lines. → `landing-hero-mobile-light.png`
- **Hero preview vs. the real dashboard:** the mockup shows USD figures and a dense, smooth chart, while the live app defaults to ₹ and renders sparse demo data with empty states — the representation is noticeably more finished than the product at first run. → `landing-hero-desktop-light.png` vs `dashboard-full-desktop-light.png`
- **Hero background:** the faint horizontal ruling passes behind body copy and competes with text rows at small sizes. → `landing-hero-mobile-light.png`
- **Feature grid:** the full-width "Offline-first" card's content occupies only its left third, leaving a large empty right area; the small muted icons are also very low-presence against the card titles. → `landing-features-desktop-light.png`
- **Offline section:** the amber/green status panels are the most saturated elements on the page and outweigh the adjacent heading and copy; the demo card is also narrower than its text column, leaving asymmetric whitespace. → `landing-offline-desktop-light.png`
- **Theme demo:** the mini dashboard snippet repeats the hero preview's balance block almost identically, so the section reads as a second hero rather than a demo of theming. → `landing-theme-demo-desktop-light.png`
- **Final CTA:** the solid navy block is the largest single colour field on the page, with one small centred button sitting in a lot of empty space. → `landing-cta-desktop-light.png`

## Open questions for the designer

- Offline explainer: keep the static three-step panel, or is a short looping animation/GIF of offline → pending → synced worth it?
- Feature grid: is the final version nine cards (current), or a reduced set? Should any card carry imagery instead of icon-plus-text?
- Hero visual: keep the in-code product mockup, or commission a real screenshot / photographic treatment? Related: USD in the mockup vs. the app's INR default — which should the page show?
- Theme-demo section: keep an interactive toggle on the landing page, or fold dark mode into a footnote/link?
- Mobile header: what pattern (visible Sign in, menu button, persistent CTA) fits the rest of the system?
- Overall density: the page is currently text-and-cards only — is that the intended register for this audience, or should any section gain illustration/photography?

## Out of scope

This report covers visual and UX presentation only — hierarchy, spacing, typography, colour balance, and imagery gaps. It does not cover code quality, performance, accessibility compliance beyond what is visible in the renders, or functional behaviour; those are handled in separate audits.
