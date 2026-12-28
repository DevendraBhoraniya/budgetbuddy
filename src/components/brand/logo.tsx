import { cn } from '@/lib/utils';

/** Open-ledger mark: two pages and a brass bookmark on an evergreen tile. Decorative; pair with text. */
export const LogoMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} aria-hidden="true" focusable="false">
    <rect width="64" height="64" rx="14" fill="hsl(var(--brand-mark-tile))" />
    <rect x="12" y="14" width="19" height="36" rx="3" fill="hsl(var(--brand-mark-page))" />
    <rect x="33" y="14" width="19" height="36" rx="3" fill="hsl(var(--brand-mark-page))" />
    <path d="M28.5 11h7v27l-3.5-4.5L28.5 38z" fill="hsl(var(--brand-mark-ribbon))" />
  </svg>
);

export const Logo = ({ className }: { className?: string }) => (
  <span className={cn('inline-flex items-center gap-2', className)}>
    <LogoMark className="h-6 w-6" />
    <span className="text-h3 text-foreground">BudgetBuddy</span>
  </span>
);
