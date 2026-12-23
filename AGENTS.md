# BudgetBuddy — Agent & Contributor Rules

This file is the project rulebook. Every human and every AI agent contributing to this repo must follow it. If a rule conflicts with existing code, update the existing code to match the rule.

## Core principles

**DRY — Don't Repeat Yourself**
If the same logic appears in two places, extract it into a single reusable function or utility. Never duplicate logic to save time.

**Simplicity first**
If a task can be done in one clean function, do not split it into multiple functions. One function doing one job is better than three functions doing pieces of the same job.

**Brevity**
If something can be done in two lines, do not write five. Remove unnecessary variables, wrappers, and comments.

**Single responsibility**
Each function, hook, service, and component does one thing well. A component renders UI. A service calls the API. A hook manages state. A util transforms data.

**No redundancy**
Repeated patterns (formatting, validation, date math, API error handling) must live in shared helpers under `src/utils/` or `src/services/`, not inline in pages or components.

**Readability**
Prefer clear, self-documenting code over clever code. Use descriptive names. Avoid clever one-liners that need explanation.

**Maintainability**
Every addition should reduce overall complexity, or at least not increase it. If a change adds abstraction without reducing duplication, reject it.

---

## Code rules

### Types (TypeScript)
- No `any`. Use `unknown` only when you truly do not know the shape, then narrow it immediately.
- Define interfaces in `src/types/index.ts`. Do not redefine the same shape in two files.
- Export types, do not duplicate them.

### Naming
- Files: `kebab-case` (e.g. `transaction.service.ts`, `income-expense-chart.tsx`).
- Components: `PascalCase` (e.g. `BalanceCard`, `TransactionRow`).
- Functions, hooks, variables: `camelCase` (e.g. `useAuth`, `formatCurrency`, `isAdmin`).
- Constants: `UPPER_SNAKE_CASE` only for true app-wide constants in `src/constants/index.ts`.

### Folder discipline
- Business logic goes in `src/services/`, never directly in a page.
- Reusable UI goes in `src/components/`. Page-specific UI can live next to the page but should be extracted if reused.
- Pure helpers go in `src/utils/`.
- Route-level components go in `src/pages/`.
- Do not create new top-level folders under `src/` without a clear reason.

### Functions
- One function, one job. If a function does more than one thing, split it.
- Keep functions short. Prefer 2–10 lines. If a function exceeds ~20 lines, extract a helper.
- Prefer early returns over nested `if` / `else` blocks.
- Avoid deeply nested ternaries.

### Components
- Components receive data via props and emit events via callbacks. They do not reach into global state unless using a shared hook.
- Keep presentational components dumb. Data fetching happens in hooks/services, not inside presentational components.
- Do not duplicate UI patterns. If you find yourself writing the same card/button/input structure twice, create a base component in `src/components/ui/`.

### Forms & validation
- Use `react-hook-form` + `zod` for all forms.
- Validation schemas live in `src/utils/validators.ts` or alongside the form if truly form-specific.
- Do not duplicate validation logic inline.

### API / PocketBase
- All PocketBase calls go through `src/services/`. Pages and components call services, not `pb` directly.
- Each service file handles one collection (`auth.service.ts`, `transaction.service.ts`, `log.service.ts`).
- Service functions return data or throw. They do not handle UI state.
- Error handling happens at the service boundary. UI shows errors; services do not swallow them.

### Logging
- App logs are written to PocketBase `app_logs` via `src/lib/logger.ts`.
- Do not use `console.log` in production code paths. Remove debugging logs before committing.

### Styling
- Use Tailwind utility classes. Do not create custom CSS files unless Tailwind cannot express the style.
- Keep component styles inline via `className`. Do not use CSS modules or styled-components.

### Imports
- Use explicit imports. Avoid barrel exports (`index.ts` re-exporting everything) unless they materially reduce import noise across many files.
- Import order: external packages first, then relative imports sorted by path depth.

### Testing & quality
- Run `npm run build` before committing. It must pass with zero TypeScript errors.
- No `// @ts-ignore` or `// @ts-nocheck` unless absolutely unavoidable, and then add a comment explaining why.
- Every new feature must include its TypeScript types. If you add a field to a transaction, update the type.

### Git
- Commit messages follow Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`.
- Do not commit `pb_data/`, `.env`, `dist/`, or `node_modules/`.

---

## What not to do

- Do not duplicate logic to "move faster."
- Do not add abstraction "for later" if it is not used now.
- Do not create wrapper components that add no behavior.
- Do not add dependencies for one-line utility functions (use standard library or existing deps).
- Do not leave `console.log`, `debugger`, or commented-out code in commits.

---

## Design system

Follow DESIGN.md at the repository root for all UI work: layout, color, type, spacing and components.

Use its tokens through the exported theme (Tailwind classes or CSS variables). Never hard-code hex, px or font values.

Before finishing UI work, check the result against DESIGN.md.

## Decision hierarchy when stuck

1. Can this be one function? → Do that.
2. Is it repeated? → Extract to `src/utils/` or `src/services/`.
3. Is it clear without a comment? → Don't add a comment.
4. Is it shorter without losing clarity? → Make it shorter.
5. Does it follow the existing structure? → Put it where the pattern already lives.