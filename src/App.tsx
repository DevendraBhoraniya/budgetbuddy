import { lazy, Suspense, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useRealtime } from '@/hooks/useRealtime';
import { CurrencyProvider } from '@/contexts/CurrencyContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { NavigationProvider, useNavigation } from '@/contexts/NavigationContext';
import { AppShell } from '@/components/layout/app-shell';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query';
import { Toast, ToastProvider } from '@/components/overlays/toast-provider';
import { CardSkeleton, PageSkeleton, Skeleton } from '@/components/data-display/skeleton';
import { ErrorBoundary } from '@/components/overlays/error-boundary';
import { registerSyncHandlers } from '@/services/sync.service';
import { recurringService } from '@/services/recurring.service';
import { applyTheme, getThemePreference } from '@/lib/theme';
import { hasCurrentConsent } from '@/utils/consent';
import { ConsentGate } from '@/components/layout/consent-gate';
import { StorageNotice } from '@/components/layout/storage-notice';

const lazyPage = <T extends Record<string, React.ComponentType>>(loader: () => Promise<T>, name: keyof T) =>
  lazy(() => loader().then((module) => ({ default: module[name] })));

const Landing = lazyPage(() => import('./pages/Landing'), 'Landing');
const Login = lazyPage(() => import('./pages/Login'), 'Login');
const Dashboard = lazyPage(() => import('./pages/Dashboard'), 'Dashboard');
const Transactions = lazyPage(() => import('./pages/Transactions'), 'Transactions');
const Admin = lazyPage(() => import('./pages/Admin'), 'Admin');
const Settings = lazyPage(() => import('./pages/Settings'), 'Settings');
const Categories = lazyPage(() => import('./pages/Categories'), 'Categories');
const Budgets = lazyPage(() => import('./pages/Budgets'), 'Budgets');
const SavingsGoals = lazyPage(() => import('@/pages/SavingsGoals'), 'SavingsGoals');
const Bills = lazyPage(() => import('./pages/Bills'), 'Bills');
const Recurring = lazyPage(() => import('./pages/Recurring'), 'Recurring');
const Export = lazyPage(() => import('./pages/Export'), 'Export');
const Backup = lazyPage(() => import('./pages/Backup'), 'Backup');
const Analytics = lazyPage(() => import('./pages/Analytics'), 'Analytics');
const NotFound = lazyPage(() => import('./pages/NotFound'), 'NotFound');
const Privacy = lazyPage(() => import('./pages/Privacy'), 'Privacy');
const Terms = lazyPage(() => import('./pages/Terms'), 'Terms');
const Cookies = lazyPage(() => import('./pages/Cookies'), 'Cookies');
const Licenses = lazyPage(() => import('./pages/Licenses'), 'Licenses');

const LEGAL_PAGES: Partial<Record<string, React.LazyExoticComponent<() => React.JSX.Element>>> = {
  '/privacy': Privacy,
  '/terms': Terms,
  '/cookies': Cookies,
  '/licenses': Licenses,
};

const PAGE_META: Record<string, { title: string; description: string }> = {
  home: { title: 'BudgetBuddy — Your money, kept in one ledger', description: 'Track income, budgets, savings goals and bills. Offline-first, self-hostable personal finance.' },
  login: { title: 'Sign in · BudgetBuddy', description: 'Sign in or create your BudgetBuddy account.' },
  dashboard: { title: 'Dashboard · BudgetBuddy', description: 'Your balance, budgets, recent transactions and goals at a glance.' },
  transactions: { title: 'Transactions · BudgetBuddy', description: 'Search and filter your income and expenses.' },
  budgets: { title: 'Monthly Budgets · BudgetBuddy', description: 'Set monthly spending limits and track progress.' },
  categories: { title: 'Categories · BudgetBuddy', description: 'Organise income and expenses by category.' },
  savingsGoals: { title: 'Savings Goals · BudgetBuddy', description: 'Track savings targets and deposits.' },
  bills: { title: 'Bill Reminders · BudgetBuddy', description: 'Keep one-off and monthly bills on schedule.' },
  recurring: { title: 'Recurring Transactions · BudgetBuddy', description: 'Manage recurring income and expenses.' },
  analytics: { title: 'Analytics · BudgetBuddy', description: 'Monthly income, spending and savings trends.' },
  export: { title: 'Export Data · BudgetBuddy', description: 'Export transactions as CSV, Excel or PDF.' },
  backup: { title: 'Backup & Restore · BudgetBuddy', description: 'Export or import your complete financial data.' },
  settings: { title: 'Settings · BudgetBuddy', description: 'Manage your account and preferences.' },
  admin: { title: 'Admin Panel · BudgetBuddy', description: 'Manage BudgetBuddy users.' },
  notFound: { title: 'Page not found · BudgetBuddy', description: 'The page you are looking for does not exist.' },
  privacy: { title: 'Privacy Policy · BudgetBuddy', description: 'What data BudgetBuddy collects, why, where it is stored and your rights.' },
  terms: { title: 'Terms of Service · BudgetBuddy', description: 'Terms for using BudgetBuddy.' },
  cookies: { title: 'Cookie & Storage Policy · BudgetBuddy', description: 'Cookies, local storage, IndexedDB and caches used by BudgetBuddy.' },
  licenses: { title: 'Third-Party Licenses · BudgetBuddy', description: 'Licences for the fonts, icons, images and software BudgetBuddy uses.' },
};

const resolveRouteKey = (path: string, isAuthenticated: boolean) => {
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  if (path === '/cookies') return 'cookies';
  if (path === '/licenses') return 'licenses';
  if (!isAuthenticated) return path === '/login' ? 'login' : 'home';
  if (path === '/' || path === '/dashboard') return 'dashboard';
  const key = path.replace(/^\//, '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  return Object.prototype.hasOwnProperty.call(PAGE_META, key) ? key : 'notFound';
};

const applyPageMeta = (key: string) => {
  const meta = PAGE_META[key] ?? PAGE_META.notFound;
  document.title = meta.title;
  const fields: [string, string][] = [
    ['meta[name="description"]', meta.description],
    ['meta[property="og:title"]', meta.title],
    ['meta[property="og:description"]', meta.description],
    ['meta[name="twitter:title"]', meta.title],
    ['meta[name="twitter:description"]', meta.description],
  ];
  for (const [selector, content] of fields) {
    document.querySelector(selector)?.setAttribute('content', content);
  }
};

const Routes = () => {
  const { path } = useNavigation();
  const { isAuthenticated, isLoading, user } = useAuth();

  const LegalPage = LEGAL_PAGES[path];

  useEffect(() => {
    if (!isLoading || LegalPage) applyPageMeta(resolveRouteKey(path, isAuthenticated));
  }, [path, isAuthenticated, isLoading, LegalPage]);

  if (LegalPage) {
    return (
      <Suspense fallback={<div className="min-h-[100dvh] bg-background" role="status" aria-label="Loading" />}>
        <LegalPage />
      </Suspense>
    );
  }

  const renderPage = () => {
    if (!isAuthenticated) {
      switch (path) {
        case '/login': return <Login />;
        default: return <Landing />;
      }
    }
    switch (path) {
      case '/':
      case '/dashboard': return <Dashboard />;
      case '/transactions': return <Transactions />;
      case '/admin': return <Admin />;
      case '/settings': return <Settings />;
      case '/categories': return <Categories />;
      case '/budgets': return <Budgets />;
      case '/savings-goals': return <SavingsGoals />;
      case '/bills': return <Bills />;
      case '/recurring': return <Recurring />;
      case '/export': return <Export />;
      case '/backup': return <Backup />;
      case '/analytics': return <Analytics />;
      default: return <NotFound />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
        <div className="w-full max-w-md space-y-4" role="status" aria-label="Loading">
          <Skeleton className="mx-auto h-9 w-48" />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (isAuthenticated && !hasCurrentConsent(user)) {
    return <ConsentGate />;
  }

  const page = (
    <Suspense
      fallback={
        isAuthenticated ? (
          <PageSkeleton />
        ) : (
          <div className="w-full max-w-md space-y-4" role="status" aria-label="Loading">
            <Skeleton className="mx-auto h-9 w-48" />
            <CardSkeleton />
          </div>
        )
      }
    >
      {renderPage()}
    </Suspense>
  );

  return (
    <div className="min-h-[100dvh] bg-background">
      {isAuthenticated ? (
        <AppShell>{page}</AppShell>
      ) : (
        <div className="flex min-h-[100dvh] flex-col bg-background">
          <StorageNotice />
          <main className="flex flex-1 items-center justify-center px-4">{page}</main>
        </div>
      )}
    </div>
  );
};

const AppContent = () => {
  const { user } = useAuth();
  useRealtime();

  useEffect(() => {
    applyTheme(getThemePreference());
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    return registerSyncHandlers();
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;
    let active = true;
    const invalidateRecurringData = () => {
      void queryClient.invalidateQueries({ queryKey: ['transactions', userId] });
      void queryClient.invalidateQueries({ queryKey: ['recurring', userId] });
    };
    const generate = () => {
      void recurringService.generateInstances(userId)
        .then((created) => {
          if (active && created.length) invalidateRecurringData();
        })
        .catch((error) => {
          if (!active) return;
          // Instances created before a partial failure should still show up.
          invalidateRecurringData();
          Toast.error(error instanceof Error ? `Could not generate recurring transactions: ${error.message}` : 'Could not generate recurring transactions.');
        });
    };
    generate();
    // Generation is skipped while offline; retry once connectivity returns.
    window.addEventListener('online', generate);
    return () => {
      active = false;
      window.removeEventListener('online', generate);
    };
  }, [user?.id]);

  return (
    <CurrencyProvider initialCurrency={user?.currency ?? 'INR'}>
      <NavigationProvider>
        <ToastProvider />
        <Routes />
      </NavigationProvider>
    </CurrencyProvider>
  );
};

export const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
    </AuthProvider>
  </QueryClientProvider>
);