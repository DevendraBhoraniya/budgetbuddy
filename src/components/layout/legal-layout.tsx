import type { ReactNode } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { LEGAL_LAST_UPDATED, LEGAL_POLICY_VERSION, legalConfig, legalEmailHref } from '@/config/legal';
import { Logo } from '@/components/brand/logo';

export const LEGAL_LINKS = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/cookies', label: 'Cookies' },
];

interface LegalLayoutProps {
  title: string;
  children: ReactNode;
  /** Shows the "template — not legal advice" banner. True for policy drafts, false for factual pages like licences. */
  templateNote?: boolean;
}

export const LegalLayout = ({ title, children, templateNote = true }: LegalLayoutProps) => {
  const { navigate, path } = useNavigation();
  const linkProps = (href: string) => ({
    href,
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      navigate(href);
    },
  });

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 z-50 rounded-lg bg-primary-deep px-4 py-2 text-primary-foreground">
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 w-full border-b border-border-subtle bg-background">
        <div className="container-page">
          <div className="flex h-16 items-center justify-between gap-4">
            <a {...linkProps('/')} className="inline-flex min-h-11 items-center gap-2 rounded-sm">
              <Logo />
            </a>
            <nav className="flex items-center gap-4 sm:gap-6" aria-label="Legal pages">
              {LEGAL_LINKS.map((item) => (
                <a
                  key={item.href}
                  {...linkProps(item.href)}
                  aria-current={item.href === path ? 'page' : undefined}
                  className={item.href === path
                    ? 'inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 border-primary text-body-sm font-semibold text-foreground'
                    : 'inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 border-transparent text-body-sm font-medium text-muted transition-fast hover:text-foreground'}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <main id="main" className="container-page py-10 sm:py-16">
        <div className="mx-auto max-w-prose">
          {templateNote && (
            <p role="note" className="rounded-lg border border-warning bg-warning-light px-4 py-3 text-body-sm text-warning-foreground">
              Template — not legal advice — review before relying on it.
            </p>
          )}
          <h1 className={templateNote ? 'mt-8 font-display text-h1 text-foreground' : 'font-display text-h1 text-foreground'}>{title}</h1>
          <p className="mt-2 text-body-sm text-muted">
            Version {LEGAL_POLICY_VERSION} · Last updated {LEGAL_LAST_UPDATED}
          </p>
          <div className="mt-8 space-y-10 text-body text-muted">{children}</div>
        </div>
      </main>

      <footer className="border-t border-border-subtle bg-background py-10" role="contentinfo">
        <div className="container-page">
          <div className="mx-auto flex max-w-prose flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body-sm text-muted">
              BudgetBuddy is operated by {legalConfig.operatorName}. Contact:{' '}
              {legalEmailHref() ? (
                <a href={legalEmailHref()} className="inline-flex min-h-11 items-center text-link underline-offset-4 hover:underline">{legalConfig.contactEmail}</a>
              ) : (
                legalConfig.contactEmail
              )}
            </p>
            <nav className="flex flex-wrap gap-x-4" aria-label="Footer legal">
              {LEGAL_LINKS.map((item) => (
                <a
                  key={item.href}
                  {...linkProps(item.href)}
                  aria-current={item.href === path ? 'page' : undefined}
                  className={item.href === path
                    ? 'inline-flex min-h-11 min-w-11 items-center justify-center text-body-sm font-semibold text-foreground'
                    : 'inline-flex min-h-11 min-w-11 items-center justify-center text-body-sm text-muted transition-fast hover:text-foreground'}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const InternalLink = ({ href, children }: { href: string; children: ReactNode }) => {
  const { navigate } = useNavigation();
  return (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        navigate(href);
      }}
      className="inline-flex min-h-11 items-center text-link underline-offset-4 hover:underline"
    >
      {children}
    </a>
  );
};

export const PolicySection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="text-h3 text-foreground">{title}</h2>
    <div className="mt-3 space-y-3">{children}</div>
  </section>
);

export const PolicyTable = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="overflow-x-auto" role="region" aria-label="Scrollable data table" tabIndex={0}>
    <table className="w-full border-collapse text-left text-body-sm">
      <thead>
        <tr className="border-b border-border-subtle text-foreground">
          {head.map((cell) => (
            <th key={cell} scope="col" className="py-2 pr-4 font-medium">{cell}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-border-subtle align-top">
            {row.map((cell, j) => (
              <td key={j} className="py-2 pr-4">{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
