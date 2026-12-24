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
  Moon,
  Sun,
} from '@/components/ui/icon';
import { toggleTheme } from '@/lib/theme';
import { useTheme } from '@/hooks/useTheme';
import { avatarUrl } from '@/utils/user';

export const TopBar = () => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const { navigate } = useNavigation();
  const { resolved } = useTheme();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center border-b border-border bg-background/80 px-3 backdrop-blur-sm lg:px-4 shrink-0">
      <div className="ml-auto flex items-center gap-1.5">
        <SyncStatus />
        <DropdownMenu open={userMenuOpen} onOpenChange={setUserMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2 md:px-3 py-1.5">
              {user && avatarUrl(user) ? (
                <img src={avatarUrl(user) ?? undefined} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
              ) : (
                <User className="h-4 w-4 flex-shrink-0" />
              )}
              <span className="hidden sm:inline text-sm">{user?.fullName || 'Account'}</span>
              <ChevronRight className="ml-1 h-3 w-3 flex-shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="end" className="w-48">
            <DropdownMenuLabel className="px-2 py-1.5">Account</DropdownMenuLabel>
            <DropdownMenuItem className="flex items-center gap-2 px-2 py-1.5" onClick={() => navigate('/settings')}>Settings</DropdownMenuItem>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem className="text-error flex items-center gap-2 px-2 py-1.5" onClick={logout}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          onClick={() => toggleTheme()}
          className="flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-muted"
          aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {resolved === 'dark' ? <Sun className="h-4 w-4 flex-shrink-0" /> : <Moon className="h-4 w-4 flex-shrink-0" />}
        </button>
        <button
          onClick={() => window.location.reload()}
          className="flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-muted"
          aria-label="Refresh"
        >
          <RefreshCw className="h-4 w-4 flex-shrink-0" />
        </button>
      </div>
    </header>
  );
};
