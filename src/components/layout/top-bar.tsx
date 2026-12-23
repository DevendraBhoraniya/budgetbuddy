import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { SyncStatus } from './sync-status';
import { useAuth } from '@/hooks/useAuth';
import { useNavigation } from '@/contexts/NavigationContext';
import {
  User,
  Menu as MenuIcon,
  RefreshCw,
  ChevronRight,
} from '@/components/ui/icon';

export interface TopBarProps {
  onSidebarOpenChange: (open: boolean) => void;
}

export const TopBar = ({ onSidebarOpenChange }: TopBarProps) => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const { navigate } = useNavigation();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between px-3 lg:px-4 bg-background/80 backdrop-blur-sm border-b border-border shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onSidebarOpenChange(true)}
          className="lg:hidden p-1.5 text-muted hover:bg-muted rounded-md"
          aria-label="Open menu"
        >
          <MenuIcon className="h-5 w-5 flex-shrink-0" />
        </button>
        <span className="text-xl font-bold text-primary tracking-tighter hidden sm:inline truncate">BudgetBuddy</span>
      </div>
      <div className="flex items-center gap-1.5">
        <SyncStatus />
        <DropdownMenu open={userMenuOpen} onOpenChange={setUserMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2 md:px-3 py-1.5">
              <User className="h-4 w-4 flex-shrink-0" />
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
          onClick={() => window.location.reload()}
          className="p-1.5 text-muted hover:bg-muted rounded-md"
          aria-label="Refresh"
        >
          <RefreshCw className="h-4 w-4 flex-shrink-0" />
        </button>
      </div>
    </header>
  );
};