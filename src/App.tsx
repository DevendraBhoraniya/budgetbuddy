import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Transactions } from './pages/Transactions';
import { Admin } from './pages/Admin';
import { Settings } from './pages/Settings';
import { Categories } from './pages/Categories';
import { Budgets } from './pages/Budgets';
import { SavingsGoals } from '@/pages/SavingsGoals';
import { Bills } from './pages/Bills';
import { Recurring } from './pages/Recurring';
import { Export } from './pages/Export';
import { Backup } from './pages/Backup';
import { Analytics } from './pages/Analytics';
import { NotFound } from './pages/NotFound';
import { useAuth } from '@/hooks/useAuth';
import { useEffect } from 'react';
import { CurrencyProvider } from '@/contexts/CurrencyContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { NavigationProvider, useNavigation } from '@/contexts/NavigationContext';
import { AppShell } from '@/components/layout/app-shell';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query';
import { Toast, ToastProvider } from '@/components/overlays/toast-provider';
import { registerSyncHandlers } from '@/services/sync.service';
import { recurringService } from '@/services/recurring.service';

const Routes = () => {
  const { path } = useNavigation();
  const { user, isAuthenticated } = useAuth();

  const renderPage = () => {
    if (!isAuthenticated) {
      return <Login />;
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

  return (
    <div className="min-h-screen bg-background">
      {isAuthenticated ? (
        <AppShell>{renderPage()}</AppShell>
      ) : (
        <main className="flex min-h-screen items-center justify-center bg-background px-4">
          {renderPage()}
        </main>
      )}
    </div>
  );
};

const AppContent = () => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.id) return;
    return registerSyncHandlers();
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;
    void recurringService.generateInstances(userId)
      .then((created) => {
        if (!created.length) return;
        void queryClient.invalidateQueries({ queryKey: ['transactions', userId] });
        void queryClient.invalidateQueries({ queryKey: ['recurring', userId] });
      })
      .catch((error) => {
        Toast.error(error instanceof Error ? `Could not generate recurring transactions: ${error.message}` : 'Could not generate recurring transactions.');
      });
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
      <AppContent />
    </AuthProvider>
  </QueryClientProvider>
);