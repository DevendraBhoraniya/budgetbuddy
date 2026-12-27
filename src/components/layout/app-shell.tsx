import { useState } from 'react';
import { Sidebar } from './sidebar';
import { StorageNotice } from './storage-notice';
import { TopBar } from './top-bar';
import { MobileDock } from './mobile-dock';
import { cn } from '@/lib/utils';
import { useNavigation } from '@/contexts/NavigationContext';

export interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell = ({ children }: AppShellProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { path } = useNavigation();

  return (
    <div className={cn('flex h-[100dvh] bg-background text-foreground')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 z-50 rounded-lg bg-primary-deep px-4 py-2 text-primary-foreground">
        Skip to main content
      </a>
      <Sidebar open={sidebarOpen} onOpenChange={setSidebarOpen} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <StorageNotice />
        <main id="main" className="flex-1 overflow-x-hidden overflow-y-auto bg-background p-4 pb-24 lg:p-6 lg:pb-6">
          <div key={path} className="animate-page-in mx-auto w-full max-w-[1600px]">
            {children}
          </div>
        </main>
      </div>
      <MobileDock onMore={() => setSidebarOpen(true)} />
    </div>
  );
};
