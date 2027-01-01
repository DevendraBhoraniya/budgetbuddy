import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/hooks/useAuth';
import { useNavigation } from '@/contexts/NavigationContext';
import { useLogout } from '@/hooks/useLogout';
import { Logo } from '@/components/brand/logo';
import {
  LayoutDashboard,
  List,
  Wallet,
  Target,
  Bell,
  Settings,
  ShieldCheck,
  LogOut,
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
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, group: 'Overview' },
  { name: 'Transactions', href: '/transactions', icon: List, group: 'Overview' },
  { name: 'Analytics', href: '/analytics', icon: TrendingUp, group: 'Overview' },
  { name: 'Budgets', href: '/budgets', icon: Wallet, group: 'Plan' },
  { name: 'Goals', href: '/savings-goals', icon: Target, group: 'Plan' },
  { name: 'Bills', href: '/bills', icon: Bell, group: 'Plan' },
  { name: 'Recurring', href: '/recurring', icon: ShieldCheck, group: 'Plan' },
  { name: 'Categories', href: '/categories', icon: Table, group: 'Plan' },
  { name: 'Export', href: '/export', icon: Download, group: 'Data' },
  { name: 'Backup', href: '/backup', icon: Cloud, group: 'Data' },
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

const adminItems = [
  { name: 'Admin', href: '/admin', icon: ShieldCheck, adminOnly: true },
  { name: 'Settings', href: '/settings', icon: Settings, adminOnly: false },
];

export const Sidebar = ({ open, onOpenChange }: SidebarProps) => {
  const { path, navigate } = useNavigation();
  const { user } = useAuth();
  const { requestLogout, logoutDialog } = useLogout(() => navigate('/login'));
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

  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || isDesktop) return;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        return;
      }
      if (e.key !== 'Tab' || !asideRef.current) return;
      const focusable = asideRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, isDesktop, onOpenChange]);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const offScreen = !open && !isDesktop;

  const handleNavClick = (href: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigate(href);
    handleClose();
  };

  return (
    <>
      {logoutDialog}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-overlay lg:hidden"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}
      <aside
        ref={asideRef}
        aria-hidden={offScreen || undefined}
        aria-label="Navigation menu"
        role={isDesktop ? undefined : 'dialog'}
        aria-modal={!isDesktop && open ? true : undefined}
        className={cn(
          'fixed left-0 top-0 z-50 h-dvh w-64 border-r border-border-subtle bg-surface transition-transform duration-200 ease-out',
          open ? 'translate-x-0' : '-translate-x-full',
          'lg:relative lg:translate-x-0 lg:border-r lg:border-border-subtle'
        )}
      >
      <div className="flex h-full flex-col">
        <div className="flex h-14 items-center justify-between px-3 border-b border-border-subtle shrink-0">
          <Logo className="min-w-0" />
          <button
            ref={closeRef}
            onClick={handleClose}
            className="flex h-10 w-10 items-center justify-center lg:hidden rounded-md text-muted hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            aria-label="Close sidebar"
            tabIndex={offScreen ? -1 : undefined}
          >
            <X className="h-4 w-4 flex-shrink-0" />
          </button>
        </div>
        <nav className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5" role="navigation" aria-label="Main navigation">
          {navItems.map((item, index) => (
            <div key={item.name}>
              {(index === 0 || navItems[index - 1].group !== item.group) && (
                <p className="px-2 pb-1 pt-3 text-caption text-muted first:pt-1">{item.group}</p>
              )}
              <a
                href={item.href}
                onClick={handleNavClick(item.href)}
                tabIndex={offScreen ? -1 : undefined}
                aria-current={item.href === path ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-2.5 rounded-md font-medium w-full py-1.5 px-2 text-muted transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  item.href === path
                    ? 'bg-primary-light text-on-primary-light ring-1 ring-inset ring-primary/40'
                    : 'hover:bg-surface-hover hover:text-foreground'
                )}
              >
                <item.icon className={cn('h-4 w-4 shrink-0', item.href === path && 'text-on-primary-light')} />
                <span className="truncate">{item.name}</span>
                {item.href === path && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
              </a>
            </div>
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
                  aria-current={item.href === path ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-md font-medium w-full py-1.5 px-2 text-muted transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    item.href === path
                      ? 'bg-primary-light text-on-primary-light ring-1 ring-inset ring-primary/40'
                      : 'hover:bg-surface-hover hover:text-foreground'
                  )}
                >
                  <item.icon className={cn('h-4 w-4 flex-shrink-0', item.href === path && 'text-on-primary-light')} />
                  <span className="truncate">{item.name}</span>
                  {item.href === path && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
                </a>
              ))}
            </>
          )}
        </nav>
        <div className="space-y-2 p-3 border-t border-border-subtle shrink-0">
          {installPrompt && (
            <Button
              variant="secondary"
              className="w-full py-1.5"
              tabIndex={offScreen ? -1 : undefined}
              onClick={() => {
                void installPrompt.prompt();
                setInstallPrompt(null);
              }}
            >
              <Download className="h-4 w-4 flex-shrink-0" />
              Install app
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full py-1.5"
            onClick={() => void requestLogout()}
            tabIndex={offScreen ? -1 : undefined}
          >
            <LogOut className="h-4 w-4 flex-shrink-0" />
            Logout
          </Button>
        </div>
      </div>
      </aside>
    </>
  );
};