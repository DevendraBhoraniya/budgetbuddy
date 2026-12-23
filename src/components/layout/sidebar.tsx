import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/hooks/useAuth';
import { useNavigation } from '@/contexts/NavigationContext';
import {
  LayoutDashboard,
  List,
  Wallet,
  Target,
  Bell,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Table,
  TrendingUp,
  Download,
  Cloud,
} from '@/components/ui/icon';

interface SidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Transactions', href: '/transactions', icon: List },
  { name: 'Budgets', href: '/budgets', icon: Wallet },
  { name: 'Goals', href: '/savings-goals', icon: Target },
  { name: 'Bills', href: '/bills', icon: Bell },
  { name: 'Recurring', href: '/recurring', icon: ShieldCheck },
  { name: 'Categories', href: '/categories', icon: Table },
  { name: 'Analytics', href: '/analytics', icon: TrendingUp },
  { name: 'Export', href: '/export', icon: Download },
  { name: 'Backup', href: '/backup', icon: Cloud },
];

const adminItems = [
  { name: 'Admin', href: '/admin', icon: ShieldCheck, adminOnly: true },
  { name: 'Settings', href: '/settings', icon: Settings, adminOnly: false },
];

export const Sidebar = ({ open, onOpenChange }: SidebarProps) => {
  const { path, navigate } = useNavigation();
  const { user, logout } = useAuth();
  const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);

  // The sidebar is only visually off-screen below lg; match lg (1024px) so the
  // closed sidebar never goes inert on desktop, where it is always visible.
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const offScreen = !open && !isDesktop;

  const handleNavClick = (href: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigate(href);
    handleClose();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}
      <aside
        aria-hidden={offScreen || undefined}
        className={cn(
          'fixed left-0 top-0 z-50 h-screen w-64 border-r border-border bg-surface transition-transform duration-300',
          open ? 'translate-x-0' : '-translate-x-full',
          'lg:relative lg:translate-x-0 lg:border-r lg:border-border'
        )}
      >
      <div className="flex h-full flex-col">
        <div className="flex h-14 items-center justify-between px-3 border-b border-border shrink-0">
          <span className="text-xl font-bold text-primary tracking-tighter truncate">BudgetBuddy</span>
          <button
            onClick={handleClose}
            className="lg:hidden p-1 text-muted hover:bg-muted rounded-md"
            aria-label="Close sidebar"
            tabIndex={offScreen ? -1 : undefined}
          >
            <X className="h-4 w-4 flex-shrink-0" />
          </button>
        </div>
        <nav className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5" role="navigation" aria-label="Main navigation">
          {navItems.map((item) => (
            <a
              key={item.name}
              href={item.href}
              onClick={handleNavClick(item.href)}
              tabIndex={offScreen ? -1 : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-md font-medium w-full py-1.5 px-2 text-muted transition-colors',
                'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background',
                item.href === path
                  ? 'bg-primary-light text-primary dark:bg-primary-800 dark:text-primary-foreground'
                  : 'hover:bg-muted hover:text-foreground'
              )}
            >
              <item.icon className={cn('h-4 w-4 flex-shrink-0', item.href === path && 'text-primary dark:text-primary-foreground')} />
              <span className="truncate">{item.name}</span>
            </a>
          ))}
          {user && (
            <>
              <Separator className="my-1.5 border-border" />
              {adminItems
                .filter((item) => !item.adminOnly || user.role === 'admin')
                .map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  onClick={handleNavClick(item.href)}
                  tabIndex={offScreen ? -1 : undefined}
                  className={cn(
                    'flex items-center gap-2.5 rounded-md font-medium w-full py-1.5 px-2 text-muted transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background',
                    item.href === path
                      ? 'bg-primary/10 text-primary'
                      : 'hover:bg-muted hover:text-foreground'
                  )}
                >
                  <item.icon className={cn('h-4 w-4 flex-shrink-0', item.href === path && 'text-primary')} />
                  <span className="truncate">{item.name}</span>
                </a>
              ))}
            </>
          )}
        </nav>
        <div className="p-3 border-t border-border shrink-0">
          <Button
            variant="outline"
            className="w-full py-1.5"
            onClick={handleLogout}
            tabIndex={offScreen ? -1 : undefined}
          >
            <LogOut className="h-4 w-4 mr-2 flex-shrink-0" />
            Logout
          </Button>
        </div>
      </div>
      </aside>
    </>
  );
};