import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { User, Currency } from '@/types';
import { authService } from '@/services/auth.service';
import { pb } from '@/lib/pocketbase';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  signup: (email: string, password: string, fullName: string, currency?: Currency) => Promise<User>;
  refreshUser: () => Promise<User | null>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isRestoring = useRef(true);

  // Initialize auth state from PocketBase
  useEffect(() => {
    const initAuth = async () => {
      setIsLoading(true);
      try {
        setUser(await authService.restoreSession());
      } catch (err) {
        console.error('Auth initialization failed:', err);
        setUser(null);
      } finally {
        isRestoring.current = false;
        setIsLoading(false);
      }
    };
    initAuth();

    // Mirror auth changes (e.g. logout in another tab) once startup validation finishes.
    const unsubscribe = pb.authStore.onChange(() => {
      if (!isRestoring.current) setUser(authService.getCurrentUser());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const user = await authService.login(email, password);
    setUser(user);
    return user;
  }, []);

  const signup = useCallback(async (email: string, password: string, fullName: string, currency?: Currency) => {
    const user = await authService.signup(email, password, fullName, currency);
    setUser(user);
    return user;
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = await authService.restoreSession();
    setUser(currentUser);
    return currentUser;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, signup, refreshUser, logout, isAuthenticated: !!user, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};