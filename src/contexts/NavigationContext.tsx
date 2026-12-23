import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';

interface NavigationContextType {
  path: string;
  navigate: (to: string) => void;
}

const NavigationContext = createContext<NavigationContextType | null>(null);

export const NavigationProvider = ({ children }: { children: ReactNode }) => {
  const [path, setPath] = useState(window.location.pathname);

  const navigate = useCallback((to: string) => {
    window.history.pushState({}, '', to);
    setPath(to);
  }, []);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    const onHashChange = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  // Sync path on mount and periodically to handle direct navigation
  useEffect(() => {
    const syncPath = () => setPath(window.location.pathname);
    syncPath();
    const interval = setInterval(syncPath, 50);
    return () => clearInterval(interval);
  }, []);

  return (
    <NavigationContext.Provider value={{ path, navigate }}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
};