# BudgetBuddy UI Upgrade Guide

Baseline: `design-review/REPORT.md` and the 54 screenshots in `design-review/` (desktop 1440 / tablet 768 / mobile 375, light + dark, section crops + live Dashboard). This is a planning document — no code changes are requested by it directly; every item below is written so a designer or implementer can act without re-deciding the judgement calls.

Items marked **RECOMMENDATION TO CONFIRM** are the report's open questions carried forward with a proposed default. Everything else is decided.

---

## 1. Design direction — "The Ledger"

**Commitment: precise, analytical fintech minimalism with a paper-ledger soul — exact, calm, private.**

BudgetBuddy's own privacy section makes honesty its personality: no tracking, no ads, data on a server the user owns. That only works visually if the site feels like an instrument, not an ad — quiet surfaces, hairlines, tabular numbers set like type, and exactly one rich moment per screen where colour and craft are spent. The ledger world (ruled paper, ink navy, mono figures) is already latent in the current design; the upgrade makes it deliberate and consistent instead of adding decoration on top.

How every later section serves this:

- **Numbers are the imagery.** Charts, figures, and calendar heatmaps carry the richness; there is no photography, no mascot, no gradient washes anywhere.
- **One bright element per screen.** Hero: the drawn chart inside the product preview. Everything around it stays in the tinted-neutral ramp with one navy accent used only where it means something (primary action, the one figure that matters).
- **Chrome stays quiet or it doesn't ship.** If a fix needs saturation, motion, or a second hue, it contradicts this section and must be reworked — §2 flags the two places where that tension is real (offline demo panels, CTA block).
- **Signature detail, used consistently:** tabular mono figures aligned in columns, and the faint ledger ruling confined to paper-like moments (hero right field, empty states). One detail, everywhere it belongs, nowhere else.

Direction test for any future proposal: *could this belong to a bank's marketing page?* If yes, it fails — the page must read as a private ledger kept by a careful person.

## 2. Fixing the report's findings

Each item below follows `design-review/REPORT.md` order. Screenshot references are exact files in `design-review/`.

### 2.1 Hero accent words disappear (dark) / vanish into the headline (light)
Refs: `landing-hero-desktop-dark.png`, `landing-hero-desktop-light.png`

The accent spans ("one ledger", "savings goal", "signal", "stays yours") currently use the generic `text-primary`, which resolves to near-black navy in light ( indistinguishable from the headline colour) and to a dark navy step in dark mode that is nearly invisible on the dark background.

**Resolution:** introduce one semantic display-accent token, used *only* for accent words in display headlines (hero + the four section headings). Light: `hsl(var(--accent-600))` (211 55% 30%). Dark: `hsl(var(--accent-700))` (211 55% 70%). Acceptance test before shipping: ≥ 4.5:1 contrast against the page background in both themes, and visibly distinct hue/saturation from the foreground token at a glance. This is the single sanctioned exception to §10's "no token value changes" rule — it adds a mapping, it revalues nothing else. Re-capture both hero files after the change; the accent word must read as steel-blue in both.

### 2.2 Mobile header is a bare logo
Ref: `landing-hero-mobile-light.png` (full pattern spec in §7)

**Resolution (summary):** below 768px the header becomes logo left, and a persistent right cluster — theme toggle, quiet "Sign in" text link, compact "Get started" button — with no hamburger. Anchor links live in the hero's secondary button and the footer, which is where mobile users already are. See §7 for exact sizing/visibility rules.

### 2.3 Hero preview stats cramp on mobile
Ref: `landing-hero-mobile-light.png` (layout spec in §7)

**Resolution (summary):** below 640px the preview reflows instead of shrinking: the three money figures become full-width label/figure rows separated by hairlines, the chart drops to 96px tall, and the budget/trip cards stack in one column. No type goes below 12px. See §7.

### 2.4 The mockup reads more finished than the real app
Refs: `landing-hero-desktop-light.png` vs `dashboard-full-desktop-light.png`

The mockup shows USD figures, a dense smooth chart, and a populated dashboard; a first-run user gets a ₹-denominated, mostly empty app with a flat chart. The gap reads as a broken promise.

**Resolution:** stop presenting the preview as a literal screenshot — redesign it as an explicitly stylised "potential" view (full rationale in §5): remove the app-chrome top bar, present the panel as a floating artefact on the ledger background, switch figures to ₹ (the app's actual default currency), and use first-month-plausible data (one salary, a handful of expenses, one goal part-funded) so the scene is achievable in an afternoon, not an enterprise demo. The dense chart stays — it is the hero's one bright element — but because the panel no longer mimics a window, nobody reads it as a screenshot of their first run.

### 2.5 Ledger ruling runs behind body text
Ref: `landing-hero-mobile-light.png` (visible behind the subcopy)

**Resolution:** confine the ruling to the right-hand field behind the preview panel only: an absolutely positioned layer covering the right 55% of the hero, masked with a horizontal linear fade to transparent at its left edge, same 32px period and opacity. The text column sits on flat background. If the masked layer still competes at mobile widths, hide it below 768px entirely (preview is full-width there, so the texture has nowhere calm to live).

### 2.6 Feature grid: empty wide card + washed-out icons
Ref: `landing-features-desktop-light.png`

**Resolution:** fill the Offline-first wide card's right two-thirds with the sync diagram from §5 (Device → Queue → Server, hairline connectors, one status word under each node) instead of leaving it blank — the card becomes the grid's second visual moment at small scale. Feature icons: keep one set at one size (20px), but move them from the lightest muted step to the secondary text role (`--light-600`) so they register at a glance; icons never get their own colours.

### 2.7 Offline section: saturated panels, asymmetric whitespace
Ref: `landing-offline-desktop-light.png`

**Resolution:** demote the two full-tint panels to the page's normal language: neutral surface, hairline border, and colour carried only by a small status dot + icon + status word (amber for offline/pending, green only on the final synced state). The demo card takes the full column width (no `max-w-md`), and the grid switches from centre-aligned to top-aligned so the card's top edge lines up with the eyebrow/heading block instead of floating mid-column. This is the §1 contradiction flagged earlier: saturation belongs to the one bright element (the hero chart), not to a demo panel.

### 2.8 Theme demo duplicates the hero preview
Ref: `landing-theme-demo-desktop-light.png`

**Resolution:** change the demo snippet's crop, not its behaviour. Show a *detail* crop — one recent-transaction row and the monthly-budget bar — instead of repeating the balance block. The toggle stays interactive (it is the section's point), but the snippet must not look like a second hero. **RECOMMENDATION TO CONFIRM:** keep the interactive demo section at all (§3 gives it motion treatment); the crop change above is the decided part.

### 2.9 CTA: large empty navy field
Ref: `landing-cta-desktop-light.png` (rebalancing spec in §6)

**Resolution:** shrink the block and give its width a job: section padding drops to `py-20` (from `py-24 sm:py-32`), headline goes to display size, and under the button a single hairline-separated mono caption row ("Open source · Self-hosted · No tracking") fills the horizontal axis the way the hero caption does. The navy stays solid — it is the brand block that closes the page — but at statement-section scale rather than billboard scale.

## 3. Motion and interaction design

Current state: the landing page is completely static (the app shell already has a 200ms page-enter and dialog/menu entrances; the landing has none of the choreography below). Motion is the main thing separating the current page from top-tier, and also the easiest way to make it feel cheap — so every movement below is specified, timed, and capped. Implementation note: all of this is CSS + IntersectionObserver + a count-up rAF; no animation library is required.

**Motion tokens (extend the existing system, don't replace it)**

| Token | Value | Used for |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | everything (replaces generic `ease`) |
| `--dur-fast` | 120ms | hover/focus colour steps, nav underline |
| `--dur-normal` | 200ms | hovers on cards/buttons, theme toggle icon swap |
| `--dur-enter` | 320ms | scroll reveals, hero panel entrance |
| `--dur-draw` | 900ms | chart line drawing, number count-up |
| stagger step | 60ms, max 6 items | reveals and hero internals |

All animation is transform/opacity only. `prefers-reduced-motion` disables every item in this section (the app already has the global guard; landing inherits it) and reveals resolve instantly to their final states.

**Hero entrance (on load, once, ≤1s total)**

1. Headline block fades/rises 8px over 320ms. No per-word splitting.
2. Preview panel enters at +120ms: fade + rise 12px over 480ms, settling with its existing soft shadow. It reads as the panel being placed on the ledger paper, not a window opening.
3. Inside the panel, stagger at 60ms: balance figure → stat row → chart card → bottom cards.
4. Chart draws itself: income line `stroke-dashoffset` over 900ms starting +300ms, expense line follows at +440ms, legend fades in at +1,000ms. Lines draw left-to-right at constant speed.
5. Figures count up once, synchronised with the draw: balance `$12,450.00`→(₹ per §5) over 900ms with the same easing, tabular mono throughout, landing exactly on the resting value. Count-up formatting must use the same locale/format function as the rest of the page — no intermediate format that differs from the final one.

Nothing in the hero loops. The chart never redraws, tickers never tick.

**Scroll reveals (what, not everything)**

Trigger: IntersectionObserver at 15% visibility, run once, then unobserve.

- **Section headers** (Features, Offline, Privacy, Theme demo): eyebrow rule+kicker fade first, headline rises 12px over 320ms, subcopy follows at +60ms. That's the whole choreography — the header is the signal, the body stays still.
- **Feature cards:** fade + rise 8px, 60ms stagger, capped at the first six cards (the rest arrive with the grid already settled). No per-card hover motion beyond the border step below.
- **Offline demo card:** fades/rises as one unit with its header (320ms). Internal sequencing is the loop in the next paragraph.
- **Privacy side card:** fades in place (opacity only, no rise) — it is a list, lists don't fly.
- **Not revealed:** footer, CTA block (the navy field arriving at all is the statement), anything inside the app later (§9 reuses this system sparingly).

**Offline-sync explainer — recommendation: animate it. RECOMMENDATION TO CONFIRM.**

The static three-step panel is the report's open question; the recommended default is a calm 6.5s loop *inside the existing demo card*, playing only while on screen:

- 0.0s — amber "You are offline" state (dot + text per §2.7)
- 0.8s — Coffee row slides in (60ms), "Pending" amber dot
- 1.6s — Lunch row slides in, "Pending"
- 2.6s — banner crossfades to green "Back online — syncing 2 changes"
- 3.4s — Coffee row status flips to "Synced" (check draws in 150ms)
- 4.2s — Lunch row flips to "Synced"
- 5.2s–6.5s — hold the synced state; loop fades the card content to 40% and back to step 0

Rules: pause when off-screen (IntersectionObserver), never autoplay with sound (there is none), reduced-motion shows the final synced frame statically, and the loop is the *only* looping motion on the page. If the designer prefers stillness, the fallback is the same card frozen at the "Back online" frame — but the animation is this section's one storytelling moment and earns its place.

**Micro-interactions**

- **Buttons:** hover = colour step (120ms); active/press = scale 0.98 (already in the app's button system — landing inherits it). No lift, no shadow growth on hover.
- **Nav links:** underline grows from the left over 160ms on hover (2px hairline in accent-token colour, §2.1 token), retracts on leave. The theme toggle icon crossfades with a 90° rotation over 200ms — the one playful beat allowed, because it demonstrates the feature.
- **Cards:** hover = border-color steps from `--border` to the secondary-text hairline over 150ms. No translate, no shadow change. The featured Transactions card's rows get a surface-step hover only.
- **Theme toggle in the demo section:** the snippet crossfades between themes over 250ms (colour tokens transition; layout does not move). This is the demo working as intended — keep it, with the §2.8 crop change.

**What must NOT move**

- No parallax (ruling, preview, or background layers), no marquees, no infinite tickers, no floating badges.
- No scroll-triggered animation on the Privacy list, footer, or CTA text.
- No hover movement on headings, figures, or chart lines.
- No animated layout properties anywhere (width/height/top/left/margin) — the page must never reflow because of motion.
- If a motion idea can't be tied to "this explains what happens" (sync, draw, count, theme switch), it doesn't ship. Restraint is the premium signal here.

## 4. Typography and hierarchy upgrade

Current state: one sans family (Inter) at weights 400/500/600 across display→caption, one mono for figures. It is clean but generic — nothing in the type system says "ledger," and every section heading is the same size, which is why the page feels like a card grid of text.

**Second typeface — yes, for display sizes only. RECOMMENDATION TO CONFIRM.**

- **Display face: Fraunces** (optical sizing on, weight 400–500 range, `SOFT`/`WONK` axes at default/off) for exactly two things: the hero headline and the four section titles. Fallback stack: `Georgia, 'Times New Roman', serif`. Rationale inside §1: a bookish serif at large sizes is the ledger/paper heritage made typographic; its contrast against the neutral sans body is what makes headlines feel editorial instead of templated. It never appears below 28px.
- **Everything else stays Inter** (body, UI, buttons, captions) and **JetBrains Mono** stays the figure/meta voice. Three families total, hard cap — no fourth voice ever.
- If the serif is rejected in review, the fallback is decided now: keep Inter everywhere, hero headline at the 76px size below with tracking −0.03em. Do not substitute a different display face without revisiting §1.

**Scale (Major-third 1.25 off a 16px base, locked to the existing tokens where they already fit)**

| Role | Size | Leading | Tracking | Face/weight |
|---|---|---|---|---|
| Hero display | `clamp(2.75rem, 5.5vw, 4.25rem)` | 1.04 | −0.015em | Fraunces 480 |
| Section title | `clamp(1.9rem, 3.5vw, 2.6rem)` | 1.08 | −0.01em | Fraunces 480 |
| Card title | 18px (`--text-h3`) | 1.5 | 0 | Inter 500 |
| Body | 16–18px | 1.5–1.6 | 0 | Inter 400 |
| Kicker/meta | 12px mono | 1.4 | 0 | JetBrains Mono 400, sentence case |
| Figures | match context | — | tabular | JetBrains Mono |

Rules carried over from the existing system and kept: weights 400/500 only (600 at most for a rare emphasis), hierarchy by size and colour not weight, no italic emphasis, no negative tracking below display sizes, one number format per screen.

**Making section headers editorial instead of card-grid text**

Three changes, applied identically to all four content sections:

1. **Numbered kickers:** every section opens with the mono kicker pattern — a 32px hairline, then `01 · Features`, `02 · Offline`, `03 · Privacy`, `04 · Theme` in mono caption case. The index number is the signature detail from §1 doing quiet work.
2. **Measure discipline:** section subcopy capped at 62ch (`max-w-[62ch]`), left-aligned against the kicker rule. The centred Theme-demo header is the one exception (it frames an interactive card) and keeps its centred measure.
3. **Title/body gap steps up:** kicker→title 16px, title→subcopy 16px, subcopy→content 48px. The 48px break is what separates "header" from "grid" — today that gap is uniform, which is why headers don't read as headers.

## 5. Imagery and illustration direction

**Recommendation: no photography, no stock, no mascot. One custom motif system: technical-drawing data-viz.**

All imagery on the page is drawn from the product's own world: hairline rules, mono labels, chart lines, calendar heatmaps, and one sync diagram. This fits a finance tool (abstract data motifs read as competence, stock photos of smiling people at laptops would contradict the privacy honesty in §1) and it extends cleanly into the app (§9). The system has exactly three motifs, reused:

1. **Ledger field** — the hero ruling (§2.5), confined behind the preview.
2. **Sync diagram** — Device → Queue → Server nodes on a hairline, used in the wide Offline-first card (§2.6). Flat, navy-on-neutral, mono labels; no device illustrations, no characters.
3. **Heatmap/calendar cells** — a small 7×5 grid of accent-alpha squares as the texture inside the wide card if the diagram is rejected (**fallback, decided now** — pick one in review, not both).

**Hero mockup vs. real dashboard — decision: stylised "potential" view, reframed as an artefact.**
Per §2.4: remove the app-chrome bar so the panel reads as a floating card on the ledger field rather than a screenshot; switch all figures to ₹ (the app's actual default, seen in `dashboard-full-desktop-light.png`); use first-month-plausible data (one salary credit, ~6 expenses, one goal at 75% — achievable and still attractive); keep the dense dual-line chart as the visual moment, now justified because the panel is explicitly illustrative. Do not add a caption disclaiming it — the reframing does the work. The alternative (matching a literal first-run empty state) is rejected: an honest-but-empty hero sells nothing, and §9 carries the first-run experience into the app itself where it belongs.

**Explicitly not introduced:** hero background photography, illustrated people/devices, 3D/glass decoration, gradient meshes, or a logo redesign. The wallet glyph + wordmark stay.

## 6. Density and whitespace rebalancing

One rhythm, two section types. All values are multiples of 8px on top of the existing 4px token grid.

| Section type | Padding (desktop) | Padding (mobile) | Type |
|---|---|---|---|
| Statement (hero, CTA) | `py-32`/`py-40` hero, `py-20` CTA (§2.9) | `py-20` / `py-16` | Display size, centred text column |
| Content (features, offline, privacy, theme) | `py-24` | `py-16` | Section-title size, left-aligned |

Rules:

- **Within-section rhythm is fixed:** header block internal gaps 16px (§4), header→content 48px, card grids `gap-6`, card padding 24px. No section invents its own spacing.
- **Hero** keeps its generous `py-32 lg:py-36` because it is a statement section and the preview needs the air; the text block is vertically centred against the preview (§ layout already does this) — no dead band at the bottom of the first screen.
- **Offline asymmetry fix:** grid becomes `items-start`; demo card stretches to full column width with its top edge aligned to the kicker row. The current float comes from `items-center` + `max-w-md` (§2.7) — both go.
- **CTA:** `py-20` + display headline + mono facts strip (§2.9). The block stops being a billboard and becomes a closing statement at the same scale as the hero's typography, which is what bookends a page properly.
- **Privacy whitespace** (from the crop): the left column runs ~80px taller than the side card. Acceptable once headers share the numbered-kicker pattern (§4) — the eye reads columns, not card heights. No change beyond the kicker.

## 7. Mobile-specific redesign

Scope: ≤768px header, ≤640px hero preview. Tablet (768px) already works (`landing-hero-tablet-light.png`) and is unchanged by this section except where noted.

**Header pattern (decided, not a hamburger):**

- Left: logo (mark + wordmark).
- Right cluster, always visible, in this order: theme toggle (icon button, 40px touch target) → "Sign in" quiet text link → "Get started" primary button at compact size (height 40px, caption-size text). At 375px this cluster is ≈230px against ≈130px for the logo — it fits without a menu.
- The three anchor links (Features / Offline / Privacy) do not appear in the mobile header. They already exist in the footer and the hero's secondary button scrolls to Features; duplicating them behind a hamburger would hide the two actions that matter (Sign in, Get started) behind the three that don't.
- Below 400px: "Sign in" text link hides (the hero button and footer link remain); icon + button stay. No element ever shrinks below a 40px touch target.

**Hero preview reflow (≤640px) — reflow, don't shrink:**

- Preview padding drops 24px → 16px; the chrome-free panel (§5) needs no other mobile concession.
- Stat trio becomes three full-width rows: label left (caption, muted), figure right (mono, `text-h3`), hairline dividers between. Figures keep their size; the columns go away, not the type.
- Chart height 128px → 96px; legend stays one row.
- Budget/trip cards stack to one column; each card's caption is capped at the primary metric only ("$1,200.00 of $3,500.00") — the secondary clause ("Food is $200 over…") drops on mobile rather than wrapping to four lines. (§10 allows this copy trim as layout-necessary.)
- Headline drops to the mobile display size (44px via the clamp in §4) and stays left-aligned; CTAs stack full-width (already the case).

## 8. Section-by-section before/after intent

| Section | Current | Upgraded | Priority |
|---|---|---|---|
| Header | Logo shrugs to bare mark on mobile | Persistent Sign in + Get started at every width (§7) | High |
| Hero | Static split, accent invisible in dark, screenshot-like mockup | Ledger field + floating stylised panel, drawn chart, counted figures, display-accent token (§2.1, §2.4, §3, §5) | High |
| Features | Nine equal text cards, one blank wide card | Bento rhythm, wide card filled with sync diagram, numbered kicker header (§2.6, §4) | High |
| Offline | Saturated status panels, centred demo card | Neutral panels with dot-status, full-width card, recommended loop animation (§2.7, §3) | Medium |
| Privacy | Sound section, plain header | Numbered kicker + editorial header spacing only (§4) | Low |
| Theme demo | Interactive, but snippet duplicates hero | Detail crop (transaction row + budget bar), same toggle (§2.8) | Medium |
| CTA | Billboard navy block, small button | Compact statement block, display headline, mono facts strip (§2.9, §6) | Medium |
| Footer | Already quiet | Unchanged (anchor links already present) | Low |

## 9. What to carry into the core app UI

Five transfers, in priority order — each exists so the signed-in app doesn't feel plainer than its shopfront:

1. **The display-accent token and its usage rule** (§2.1): in the app, accent-as-text appears only on the one figure that matters per screen (savings rate, balance delta) — never as decoration. Page titles stay foreground colour; hierarchy comes from size.
2. **Chart draw-once + number tween:** Dashboard's Spending Overview chart draws its lines over 900ms on first mount per session (same easing/tokens as the hero), and balance figures tween 300ms when data refreshes instead of snapping. Reduced-motion disables both. This is the landing hero's signature moment, in miniature, where users actually live.
3. **Empty-state motif system:** first-run and empty states across Dashboard/Transactions/Budgets/Goals use the ledger field (confined ruling) + mono caption + hairline card — the same visual language as the hero's right field, so an empty account feels like a fresh ledger page, not a missing feature. This directly closes the "sparse demo data" impression in `dashboard-full-desktop-light.png`.
4. **List entrance discipline:** table/card lists stagger in at 40ms per row, capped at six rows, opacity+4px rise only, once per mount — the §3 reveal system at app density. No scroll-triggered animation inside the app shell; data always wins over choreography.
5. **Touch-target floor:** the §7 rule (40px minimum interactive height, persistent primary actions) applies to the app top bar and mobile sidebar footer as an audit pass — no new patterns, just the floor enforced.

## Open questions carried forward (recorded in `design-review/REPORT.md`)

Each has a recommended default already specified above; these need a human yes/no, not more analysis:

1. **Offline explainer: static or animated?** → Recommended default: animated loop per §3. **RECOMMENDATION TO CONFIRM.**
2. **Feature card count:** nine (current) vs. reduced? → Recommended default: keep nine, bento rhythm per §2.6. **RECOMMENDATION TO CONFIRM.**
3. **Hero visual treatment:** in-code mockup vs. real screenshot? → Recommended default: stylised potential panel per §5. **RECOMMENDATION TO CONFIRM.**
4. **Currency in the hero mockup:** USD (current) vs. ₹ (app default)? → Recommended default: ₹, per §5. **RECOMMENDATION TO CONFIRM.**
5. **Theme-demo section:** keep interactive, or fold away? → Recommended default: keep, with the §2.8 detail crop. **RECOMMENDATION TO CONFIRM.**
6. **Second (display) typeface:** Fraunces per §4, or stay single-family? → Recommended default: Fraunces for display sizes only. **RECOMMENDATION TO CONFIRM.**
7. **Mobile header:** persistent-actions pattern (§7) vs. hamburger? → Recommended default: persistent actions, no hamburger. **RECOMMENDATION TO CONFIRM.**

## 10. Explicit non-goals

This guide does **not** ask for:

- **No new features or pages** — no pricing section, testimonials, blog, onboarding tour, or new landing sections. The section order and count stay.
- **No copy rewrite** beyond what layout changes force (the mobile caption trim in §7 is the only sanctioned example). Headlines in §2/§4 refer to existing copy; if a headline must change to fit, that's a flagged exception, not a rewrite pass.
- **No token revaluation** — the navy ramp, semantic colours, spacing scale, radii, and shadows keep their current values. The one exception is the *addition* of the display-accent mapping in §2.1, required by a specific contrast failure.
- **No new dependencies by default** — motion in §3 is CSS + IntersectionObserver + rAF. An animation library needs its own justification outside this guide.
- **No photography, stock imagery, or generated illustration** (§5). No logo/mascot change.
- **No app navigation or IA changes** beyond the §9 touch-target floor and motif carry-overs.
- **No dark-mode palette redesign** — dark tokens stay; only the §2.1 accent usage changes.
- **No i18n/RTL work** — out of scope for this pass entirely.
