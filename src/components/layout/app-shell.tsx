import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Sidebar } from './sidebar';
import { StorageNotice } from './storage-notice';
import { TopBar } from './top-bar';
import { MobileDock } from './mobile-dock';
import { cn } from '@/lib/utils';
import { useNavigation } from '@/contexts/NavigationContext';

export interface AppShellProps {
  children: React.ReactNode;
}

// Lazy chunks and skeletons mount shorter than the full page, so the first
// restore can be clamped; retry briefly until the saved offset sticks.
const RESTORE_DELAYS = [0, 80, 200] as const;

export const AppShell = ({ children }: AppShellProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { path } = useNavigation();
  const mainRef = useRef<HTMLElement>(null);
  const pathRef = useRef(path);
  const scrollPositions = useRef(new Map<string, number>());
  // Path currently being restored; scroll events during that window are clamped
  // snapshots, not user intent, so they must not overwrite the saved offset.
  const restoringPath = useRef<string | null>(null);

  // Remember each route's scroll offset so returning to a list page keeps its place.
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const save = () => {
      if (restoringPath.current !== null) return;
      scrollPositions.current.set(pathRef.current, main.scrollTop);
    };
    main.addEventListener('scroll', save, { passive: true });
    return () => main.removeEventListener('scroll', save);
  }, []);

  useLayoutEffect(() => {
    pathRef.current = path;
    const el = mainRef.current;
    if (!el) return;
    const target = scrollPositions.current.get(path);
    if (target === undefined) {
      el.scrollTo({ top: 0 });
      return;
    }
    restoringPath.current = path;
    const timers = RESTORE_DELAYS.map((delay) => window.setTimeout(() => el.scrollTo({ top: target }), delay));
    timers.push(window.setTimeout(() => {
      if (restoringPath.current === path) restoringPath.current = null;
    }, RESTORE_DELAYS[RESTORE_DELAYS.length - 1] + 50));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      if (restoringPath.current === path) restoringPath.current = null;
    };
  }, [path]);

  return (
    <div className={cn('flex h-[100dvh] bg-background text-foreground')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 z-50 rounded-lg bg-primary-deep px-4 py-2 text-primary-foreground">
        Skip to main content
      </a>
      <Sidebar open={sidebarOpen} onOpenChange={setSidebarOpen} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <StorageNotice />
        <main id="main" ref={mainRef} className="flex-1 overflow-x-hidden overflow-y-auto bg-background p-4 pb-28 lg:p-6 lg:pb-6">
          <div key={path} className="animate-page-in mx-auto w-full max-w-[1600px]">
            {children}
          </div>
        </main>
      </div>
      <MobileDock onMore={() => setSidebarOpen(true)} />
    </div>
  );
};