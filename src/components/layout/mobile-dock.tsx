import { cn } from '@/lib/utils';
import { useNavigation } from '@/contexts/NavigationContext';
import { LayoutDashboard, List, Wallet, Target, Menu } from '@/components/ui/icon';

const dockItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Transactions', href: '/transactions', icon: List },
  { name: 'Budgets', href: '/budgets', icon: Wallet },
  { name: 'Goals', href: '/savings-goals', icon: Target },
];

interface MobileDockProps {
  /** Opens the full sidebar drawer for everything that doesn't fit in the dock. */
  onMore: () => void;
}

/** Bottom dock navigation below lg. Quiet chrome: surface, hairline top border, one accent for the active item. */
export const MobileDock = ({ onMore }: MobileDockProps) => {
  const { path, navigate } = useNavigation();

  const handleNav = (href: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigate(href);
  };

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Main navigation"
    >
      {dockItems.map((item) => {
        const active = item.href === path;
        return (
          <a
            key={item.href}
            href={item.href}
            onClick={handleNav(item.href)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 border-t-2 py-2.5 transition-fast',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              active ? 'border-link text-link' : 'border-transparent text-muted hover:text-foreground'
            )}
          >
            <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="text-caption">{item.name}</span>
          </a>
        );
      })}
      <button
        onClick={onMore}
        aria-label="More navigation"
        className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 py-2.5 text-muted transition-fast hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="text-caption">More</span>
      </button>
    </nav>
  );
};
