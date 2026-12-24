import { toggleTheme } from '@/lib/theme';
import { useTheme } from '@/hooks/useTheme';
import { useNavigation } from '@/contexts/NavigationContext';
import { useInView } from '@/hooks/useInView';
import { useTweenNumber } from '@/hooks/useTweenNumber';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Reveal } from '@/components/data-display/reveal';
import { formatCurrency } from '@/utils/formatters';
import {
  Wallet,
  List,
  Target,
  Bell,
  RefreshCw,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Cloud,
  Download,
  Upload,
  Moon,
  Sun,
  Smartphone,
  Globe,
  Lock,
  ArrowRight,
  CheckCircle2,
  Check,
  Wifi,
  WifiOff,
  Database,
  Server,
} from '@/components/ui/icon';

const features = [
  {
    icon: List,
    title: 'Transactions',
    description: 'Income and expenses with category, note, payment method and currency. Search and filter across your whole history.',
  },
  {
    icon: Target,
    title: 'Monthly budgets',
    description: 'Set a monthly spending limit and watch progress fill as you spend. Near or over the limit shows at a glance.',
  },
  {
    icon: Upload,
    title: 'Savings goals',
    description: 'Name a goal, set a target and date, deposit as you save. Progress stays visible on the dashboard.',
  },
  {
    icon: Bell,
    title: 'Bill reminders',
    description: 'One-off or monthly bills with due dates. Mark a monthly bill paid and the next date rolls forward on its own.',
  },
  {
    icon: RefreshCw,
    title: 'Recurring transactions',
    description: 'Daily, weekly, monthly or yearly income and expenses generate themselves — without duplicates.',
  },
  {
    icon: Globe,
    title: 'Multi-currency',
    description: 'Record in USD, EUR, GBP or INR and view everything in one preferred currency at live exchange rates.',
  },
  {
    icon: Download,
    title: 'CSV & Excel export',
    description: 'Download your full transaction history as CSV or Excel whenever you need it.',
  },
  {
    icon: Cloud,
    title: 'Backup & restore',
    description: 'Export everything — transactions, budgets, goals, bills — to one file and restore it into any account.',
  },
  {
    icon: Smartphone,
    title: 'Offline-first',
    description: 'No signal, no problem. Changes queue safely on your device and sync by themselves when you are back online.',
  },
];

const navItems = [
  { href: '#features', label: 'Features' },
  { href: '#offline', label: 'Offline' },
  { href: '#privacy', label: 'Privacy' },
];

/** First-month-plausible hero figures (§5): one salary credit, expenses, one goal part-funded. */
const HERO = {
  income: 52000,
  expense: 31240,
  balance: 20760,
};

/** Numbered section kicker: 32px hairline + mono index (§4). */
const Kicker = ({ text, centered = false }: { text: string; centered?: boolean }) => (
  <p className={cn('flex items-center gap-3 font-mono text-caption text-muted', centered && 'justify-center')}>
    <span className="h-px w-8 bg-border" aria-hidden="true" />
    {text}
  </p>
);

/** One node of the Device → Queue → Server sync diagram (§5 motif 2). */
const SyncNode = ({ icon: Icon, label, status }: { icon: React.ComponentType<{ className?: string }>; label: string; status: string }) => (
  <div className="flex flex-col items-center gap-1.5 text-center">
    <span className="rounded-lg border border-border bg-background p-2.5">
      <Icon className="h-4 w-4 text-[hsl(var(--light-600))]" />
    </span>
    <span className="font-mono text-caption text-foreground">{label}</span>
    <span className="font-mono text-caption text-muted">{status}</span>
  </div>
);

/** Transaction row in the offline-sync loop. Base styles are the synced frame; keyframes drive the sequence. */
const SyncRow = ({
  icon,
  name,
  meta,
  rowClass,
  pendingClass,
  syncedClass,
}: {
  icon: React.ReactNode;
  name: string;
  meta: string;
  rowClass: string;
  pendingClass: string;
  syncedClass: string;
}) => (
  <div className={cn('flex items-center justify-between rounded-lg border border-border bg-background p-3', rowClass)}>
    <div className="flex items-center gap-3">
      <span className="text-muted">{icon}</span>
      <div>
        <p className="text-body-sm font-medium text-foreground">{name}</p>
        <p className="text-caption text-muted">{meta}</p>
      </div>
    </div>
    <span className="grid text-caption font-medium">
      <span className={cn('[grid-area:1/1] text-warning-foreground opacity-0', pendingClass)}>Pending</span>
      <span className={cn('[grid-area:1/1] flex items-center gap-1 text-success-foreground', syncedClass)}>
        <Check className="h-3 w-3" aria-hidden="true" />
        Synced
      </span>
    </span>
  </div>
);

/** Offline-sync explainer: calm 6.5s loop, paused while off-screen (§3). */
const SyncDemo = () => {
  const { ref, inView } = useInView<HTMLDivElement>();

  return (
    <div ref={ref} className={cn('overflow-hidden rounded-2xl border border-border bg-surface shadow-lg', !inView && 'sync-demo-paused')}>
      <div className="flex items-center border-b border-border px-5 py-3">
        <span className="font-mono text-caption text-muted">offline demo</span>
      </div>
      <div className="sync-fade-loop space-y-4 p-5 sm:p-6">
        <div className="grid rounded-xl border border-border bg-background px-4 py-3.5">
          <div className="sync-banner-offline [grid-area:1/1] flex items-center gap-3 opacity-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
            <WifiOff className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="text-body-sm font-medium text-foreground">You are offline</p>
              <p className="text-caption text-muted">No internet connection detected</p>
            </div>
          </div>
          <div className="sync-banner-online [grid-area:1/1] flex items-center gap-3">
            <span className="h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
            <Wifi className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <p className="text-body-sm font-medium text-foreground">Back online — syncing 2 changes</p>
          </div>
        </div>
        <SyncRow
          icon={<ArrowUp className="h-4 w-4" aria-hidden="true" />}
          name="Coffee"
          meta="₹250.00 · Just now"
          rowClass="sync-row-coffee"
          pendingClass="sync-pending-coffee"
          syncedClass="sync-synced-coffee"
        />
        <SyncRow
          icon={<ArrowDown className="h-4 w-4" aria-hidden="true" />}
          name="Lunch"
          meta="₹420.00 · 2 min ago"
          rowClass="sync-row-lunch"
          pendingClass="sync-pending-lunch"
          syncedClass="sync-synced-lunch"
        />
      </div>
    </div>
  );
};

export const Landing = () => {
  const { resolved } = useTheme();
  const darkMode = resolved === 'dark';
  const { navigate } = useNavigation();

  const balance = useTweenNumber(HERO.balance, 900);
  const income = useTweenNumber(HERO.income, 900);
  const expense = useTweenNumber(HERO.expense, 900);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    navigate(href);
  };

  const toggleDarkMode = () => {
    toggleTheme();
  };

  const stats = [
    {
      label: 'Income',
      icon: <ArrowUp className="h-4 w-4" aria-hidden="true" />,
      value: formatCurrency(income ?? 0, 'INR'),
      className: 'text-success-foreground',
    },
    {
      label: 'Expense',
      icon: <ArrowDown className="h-4 w-4" aria-hidden="true" />,
      value: formatCurrency(expense ?? 0, 'INR'),
      className: 'text-error-foreground',
    },
    {
      label: 'Net flow',
      icon: null,
      value: `+${formatCurrency((income ?? 0) - (expense ?? 0), 'INR')}`,
      className: 'text-foreground',
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 px-4 py-2 bg-primary text-primary-foreground rounded-lg">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 w-full border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="container-page">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" aria-hidden="true" />
              <span className="text-h3 text-foreground">BudgetBuddy</span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <nav className="mr-3 hidden items-center gap-6 md:flex" aria-label="Main navigation">
                {navItems.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className="relative text-body-sm font-medium text-muted transition-fast after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-0 after:bg-[hsl(var(--display-accent))] after:transition-[width] after:duration-150 hover:text-foreground hover:after:w-full"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <Button variant="ghost" size="sm" onClick={toggleDarkMode} aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} className="h-10 w-10 shrink-0 px-0">
                <span key={darkMode ? 'sun' : 'moon'} className="animate-icon-swap inline-flex">
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </span>
              </Button>
              <a href="/login" onClick={(e) => handleNavClick(e, '/login')} className="hidden text-body-sm font-medium text-muted transition-fast hover:text-foreground min-[400px]:inline">
                Sign in
              </a>
              <a href="/login" onClick={(e) => handleNavClick(e, '/login')}>
                <Button size="sm" className="h-10 shrink-0">
                  Get started
                </Button>
              </a>
            </div>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="relative overflow-hidden py-20 sm:py-28 lg:py-36" aria-labelledby="hero-heading">
          {/* Ledger ruling confined to the right field behind the preview (§2.5), hidden on mobile. */}
          <div
            className="ledger-ruling pointer-events-none absolute inset-y-0 right-0 hidden w-[55%] md:block"
            aria-hidden="true"
            style={{ maskImage: 'linear-gradient(to right, transparent, black 30%)', WebkitMaskImage: 'linear-gradient(to right, transparent, black 30%)' }}
          />
          <div className="container-page">
            <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="animate-hero-in lg:col-span-5">
                <h1 id="hero-heading" className="font-display text-display text-foreground">
                  Household money, kept in <span className="text-display-accent">one ledger</span>
                </h1>
                <p className="mt-6 max-w-xl text-body-lg text-muted">
                  Log income and expenses, set a monthly budget, track savings goals and bills. Works offline, syncs when you are back, and your data stays on a server you own.
                </p>
                <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                  <a href="/login" onClick={(e) => handleNavClick(e, '/login')}>
                    <Button size="lg" className="w-full sm:w-auto">
                      Get started
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </a>
                  <a
                    href="#features"
                    onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}
                  >
                    <Button variant="outline" size="lg" className="w-full sm:w-auto">
                      See the features
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </a>
                </div>
                <p className="mt-6 text-caption text-muted">
                  Open source · Self-hosted · No tracking
                </p>
              </div>

              {/* Stylised "potential" view (§5): floating artefact on the ledger field, no app chrome, ₹ figures. */}
              <div className="animate-hero-panel lg:col-span-7" aria-hidden="true">
                <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-xl">
                  <div className="space-y-6 p-4 sm:p-6">
                    <div className="animate-hero-in" style={{ animationDelay: '240ms' }}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <p className="text-caption text-muted">Total balance</p>
                          <p className="mt-1 text-h2 text-mono text-foreground">{formatCurrency(balance ?? 0, 'INR')}</p>
                        </div>
                        <p className="text-caption text-success-foreground">Healthy · 39.9% of income kept</p>
                      </div>
                    </div>

                    <div className="animate-hero-in grid grid-cols-1 divide-y divide-border border-t border-border pt-5 sm:grid-cols-3 sm:gap-4 sm:divide-y-0" style={{ animationDelay: '300ms' }}>
                      {stats.map((stat) => (
                        <div key={stat.label} className="flex items-baseline justify-between gap-2 py-3 sm:block sm:py-0">
                          <div className={cn('flex items-center gap-1.5 sm:mb-1', stat.className)}>
                            {stat.icon}
                            <span className="text-caption">{stat.label}</span>
                          </div>
                          <div className={cn('text-h3 text-mono', stat.className)}>{stat.value}</div>
                        </div>
                      ))}
                    </div>

                    <div className="animate-hero-in rounded-xl border border-border bg-surface p-4" style={{ animationDelay: '360ms' }}>
                      <svg viewBox="0 0 320 120" className="h-24 w-full sm:h-32" role="img" aria-label="Income above expense over the last 30 days">
                        <polyline points="0,70 40,58 80,64 120,46 160,52 200,38 240,44 280,30 320,36" pathLength={1} className="animate-draw-line" style={{ animationDelay: '300ms' }} fill="none" stroke="hsl(var(--success))" strokeWidth="2" />
                        <polyline points="0,88 40,82 80,90 120,76 160,84 200,72 240,80 280,68 320,74" pathLength={1} className="animate-draw-line" style={{ animationDelay: '440ms' }} fill="none" stroke="hsl(var(--error))" strokeWidth="2" />
                      </svg>
                      <div className="animate-fade-in mt-2 flex gap-4 text-caption text-muted" style={{ animationDelay: '1000ms' }}>
                        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'hsl(var(--success))' }} />Income</span>
                        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'hsl(var(--error))' }} />Expense</span>
                        <span className="ml-auto">Last 30 days</span>
                      </div>
                    </div>

                    <div className="animate-hero-in grid grid-cols-1 gap-4 sm:grid-cols-2" style={{ animationDelay: '420ms' }}>
                      <div className="rounded-xl border border-border bg-surface p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-caption font-medium text-foreground">Monthly budget</span>
                          <span className="text-caption text-muted">54%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-light">
                          <div className="h-full w-full origin-left rounded-full bg-primary" style={{ transform: 'scaleX(0.54)' }} />
                        </div>
                        <p className="mt-2 text-caption text-muted">
                          ₹18,900.00 of ₹35,000.00<span className="hidden sm:inline"> · Food is ₹1,200 over its category budget</span>
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-caption font-medium text-foreground">Trip fund</span>
                          <span className="text-caption text-muted">75%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-light">
                          <div className="h-full w-full origin-left rounded-full bg-success" style={{ transform: 'scaleX(0.75)' }} />
                        </div>
                        <p className="mt-2 text-caption text-muted">
                          ₹15,000.00 of ₹20,000.00<span className="hidden sm:inline"> · Electricity bill ₹1,850.00 due Dec 28</span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="bg-muted/30 py-16 sm:py-24" aria-labelledby="features-heading">
          <div className="container-page">
            <div className="mb-12 max-w-2xl">
              <Reveal mode="fade">
                <Kicker text="01 · Features" />
              </Reveal>
              <Reveal delay={60}>
                <h2 id="features-heading" className="mt-4 font-display text-h1 text-foreground">
                  From first expense to <span className="text-display-accent">savings goal</span>
                </h2>
              </Reveal>
              <Reveal delay={120}>
                <p className="mt-4 max-w-[62ch] text-body-lg text-muted">
                  Nine tools, one ledger. No plugins, no upsells, no trackers.
                </p>
              </Reveal>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, index) => {
                const featured = index === 0;
                const wide = index === features.length - 1;
                return (
                  <Reveal
                    key={feature.title}
                    className={cn('h-full', featured && 'lg:col-span-2', wide && 'lg:col-span-3')}
                    delay={Math.min(index, 5) * 60}
                  >
                    <Card className="h-full transition-[border-color] duration-150 hover:border-[hsl(var(--light-500))]">
                      <CardContent className={wide ? 'flex h-full flex-col gap-6 p-6 sm:flex-row sm:items-center' : 'flex h-full flex-col p-6'}>
                        <div className={featured ? 'grid gap-6 lg:grid-cols-2 lg:items-center' : 'contents'}>
                          <div className={wide ? 'sm:w-1/3 sm:shrink-0' : undefined}>
                            <feature.icon className="mb-4 h-5 w-5 text-[hsl(var(--light-600))]" aria-hidden="true" />
                            <h3 className="mb-2 text-h3 text-foreground">{feature.title}</h3>
                            <p className="text-body text-muted">{feature.description}</p>
                          </div>
                          {featured && (
                            <div className="space-y-2" aria-hidden="true">
                              {[
                                { name: 'Salary — December', amount: '+₹52,000.00', positive: true },
                                { name: 'Groceries', amount: '-₹2,140.00', positive: false },
                                { name: 'Electricity bill', amount: '-₹1,850.00', positive: false },
                              ].map((row) => (
                                <div key={row.name} className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
                                  <span className="text-body-sm font-medium">{row.name}</span>
                                  <span className={`text-body-sm text-mono ${row.positive ? 'text-success-foreground' : 'text-error-foreground'}`}>{row.amount}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          {wide && (
                            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4" aria-hidden="true">
                              <SyncNode icon={Smartphone} label="Device" status="Records" />
                              <span className="h-px min-w-4 flex-1 bg-border" />
                              <SyncNode icon={Database} label="Queue" status="Holds" />
                              <span className="h-px min-w-4 flex-1 bg-border" />
                              <SyncNode icon={Server} label="Server" status="Syncs" />
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <section id="offline" className="py-16 sm:py-24" aria-labelledby="offline-heading">
          <div className="container-page">
            <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
              <div className="order-2 lg:order-1">
                <Reveal mode="fade">
                  <Kicker text="02 · Offline" />
                </Reveal>
                <Reveal delay={60}>
                  <h2 id="offline-heading" className="mt-4 font-display text-h1 text-foreground">
                    Works without a <span className="text-display-accent">signal</span>
                  </h2>
                </Reveal>
                <Reveal delay={120}>
                  <p className="mt-4 max-w-[62ch] text-body-lg text-muted">
                    Every change is saved on your device first and synced to your server when the connection returns.
                  </p>
                </Reveal>
                <ul className="mt-6 max-w-md space-y-3 text-left">
                  {[
                    'Log transactions, bills and goals with no loading spinners',
                    'Changes queue on the device, stamped and ordered',
                    'Sync starts on reconnect, when the tab regains focus, or from Sync now',
                    'Recurring duplicates are detected and skipped',
                    'A small status in the header shows what is still pending',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-success mt-0.5 flex-shrink-0" aria-hidden="true" />
                      <span className="text-body text-muted">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="order-1 lg:order-2">
                <Reveal>
                  <SyncDemo />
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        <section id="privacy" className="bg-muted/30 py-16 sm:py-24" aria-labelledby="privacy-heading">
          <div className="container-page">
            <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
              <div>
                <Reveal mode="fade">
                  <Kicker text="03 · Privacy" />
                </Reveal>
                <Reveal delay={60}>
                  <h2 id="privacy-heading" className="mt-4 font-display text-h1 text-foreground">
                    Your financial data <span className="text-display-accent">stays yours</span>
                  </h2>
                </Reveal>
                <div className="mt-6 space-y-4 text-body text-muted">
                  <p>
                    Every record belongs to one user, and the server enforces it: requests for someone else's transactions, budgets, goals or bills are rejected — <strong>admin accounts included</strong>.
                  </p>
                  <ul className="list-disc space-y-2 pl-5">
                    <li>Your financial data is visible only to you</li>
                    <li>Admins manage accounts — passwords, activation — but <strong>cannot view or export anyone else's data</strong></li>
                    <li>No analytics across users: the admin panel shows accounts, never financial totals</li>
                    <li>Self-hosted on your own server — you control the machine and the data</li>
                  </ul>
                  <p>
                    Passwords are hashed by PocketBase's built-in auth. Deactivated accounts lose access immediately, tokens included.
                  </p>
                </div>
              </div>

              <Reveal mode="fade">
                <div className="bg-surface border border-border rounded-2xl p-8 shadow-lg">
                  <h3 className="text-h3 text-foreground mb-6 flex items-center gap-2">
                    <Lock className="h-5 w-5 text-primary" />
                    What we don't do
                  </h3>
                  <ul className="space-y-3 text-body text-muted">
                    {[
                      'No tracking, analytics, or telemetry',
                      'No third-party scripts or cookies',
                      'No data sharing with advertisers',
                      'No mandatory cloud sync — self-host only',
                      'No feature gating behind paywalls',
                    ].map((item, i) => (
                      <li key={i} className="flex items-center gap-3">
                        <CheckCircle2 className="h-5 w-5 text-success flex-shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24" aria-labelledby="demo-heading">
          <div className="container-page">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <Reveal mode="fade">
                <Kicker text="04 · Theme" centered />
              </Reveal>
              <Reveal delay={60}>
                <h2 id="demo-heading" className="mt-4 font-display text-h1 text-foreground">
                  <span className="text-display-accent">Dark mode</span>, everywhere
                </h2>
              </Reveal>
              <Reveal delay={120}>
                <p className="mx-auto mt-4 max-w-[62ch] text-body-lg text-muted">
                  The toggle in the header switches the whole app — this page included, instantly. The card below is a piece of the real dashboard.
                </p>
              </Reveal>
            </div>

            <div className="mx-auto max-w-2xl">
              <Card className="shadow-xl">
                <CardContent className="p-8">
                  <div className="mb-6 flex items-center justify-between gap-4">
                    <h3 className="text-h3 text-foreground">Theme</h3>
                    <Button
                      variant="outline"
                      onClick={toggleDarkMode}
                      aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                      className="min-w-36"
                    >
                      {darkMode ? (
                        <><Sun className="h-4 w-4" /> Light mode</>
                      ) : (
                        <><Moon className="h-4 w-4" /> Dark mode</>
                      )}
                    </Button>
                  </div>

                  {/* Detail crop (§2.8): one transaction row + the budget bar, not a second hero. */}
                  <div className="rounded-xl border border-border bg-background p-5" aria-hidden="true">
                    <p className="text-caption text-muted">Recent transaction</p>
                    <div className="mt-2 flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2.5">
                      <span className="text-body-sm font-medium text-foreground">Salary — December</span>
                      <span className="text-body-sm text-mono text-success-foreground">+₹52,000.00</span>
                    </div>
                    <div className="mt-5 border-t border-border pt-5">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-caption font-medium">Monthly budget</span>
                        <span className="text-caption text-muted">54% of ₹35,000.00</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-light">
                        <div className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-300" style={{ transform: 'scaleX(0.54)' }} />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="bg-primary py-16 text-primary-foreground sm:py-20" aria-labelledby="cta-heading">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center">
            <h2 id="cta-heading" className="font-display text-display">
              Start your ledger in minutes
            </h2>
            <p className="mt-4 text-body-lg text-primary-foreground/80">
              Self-host the backend on Render's free tier, or run everything on your own machine.
            </p>
            <div className="mt-8 flex justify-center">
              <a href="/login" onClick={(e) => handleNavClick(e, '/login')}>
                <Button size="lg" variant="secondary" className="w-full min-w-44 sm:w-auto">
                  Get started
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
            </div>
            <div className="mt-10 flex items-center gap-4 sm:gap-6">
              <span className="h-px flex-1 bg-primary-foreground/20" aria-hidden="true" />
              <p className="font-mono text-caption text-primary-foreground/80">
                Open source · Self-hosted · No tracking
              </p>
              <span className="h-px flex-1 bg-primary-foreground/20" aria-hidden="true" />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-background py-12" role="contentinfo">
        <div className="container-page">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              <span className="text-h3 text-foreground">BudgetBuddy</span>
            </div>
            <nav className="flex items-center gap-6" aria-label="Footer">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className="text-body-sm text-muted transition-fast hover:text-foreground"
                >
                  {item.label}
                </a>
              ))}
              <a href="/login" onClick={(e) => handleNavClick(e, '/login')} className="text-body-sm text-muted transition-fast hover:text-foreground">
                Sign in
              </a>
            </nav>
            <p className="text-body-sm text-muted">
              Open source · Built with React, PocketBase and Tailwind
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};