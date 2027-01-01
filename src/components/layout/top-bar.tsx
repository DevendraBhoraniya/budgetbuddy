import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { SyncStatus } from './sync-status';
import { useAuth } from '@/hooks/useAuth';
import { useNavigation } from '@/contexts/NavigationContext';
import {
  User,
  RefreshCw,
  ChevronRight,
} from '@/components/ui/icon';
import { avatarUrl } from '@/utils/user';
import { useLogout } from '@/hooks/useLogout';

export const TopBar = () => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { user } = useAuth();
  const { navigate } = useNavigation();
  const { requestLogout, logoutDialog } = useLogout();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center border-b border-border-subtle bg-background px-3 lg:px-4 shrink-0">
      <div className="ml-auto flex items-center gap-1.5">
        <SyncStatus />
        <DropdownMenu open={userMenuOpen} onOpenChange={setUserMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2 md:px-3 py-1.5">
              {user && avatarUrl(user) ? (
                <img src={avatarUrl(user) ?? undefined} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" width="24" height="24" loading="lazy" />
              ) : (
                <User className="h-4 w-4 flex-shrink-0" />
              )}
              <span className="sr-only sm:not-sr-only text-body-sm">{user?.fullName || 'Account'}</span>
              <ChevronRight className="ml-1 h-3 w-3 flex-shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="end" className="w-48">
            <DropdownMenuLabel className="px-2 py-1.5">Account</DropdownMenuLabel>
            <DropdownMenuItem className="flex items-center gap-2 px-2 py-1.5" onClick={() => navigate('/settings')}>Settings</DropdownMenuItem>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem className="text-error-foreground flex items-center gap-2 px-2 py-1.5" onClick={() => void requestLogout()}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          onClick={() => window.location.reload()}
          className="flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          aria-label="Refresh"
        >
          <RefreshCw className="h-4 w-4 flex-shrink-0" />
        </button>
      </div>
      {logoutDialog}
    </header>
  );
};
