import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { User, Currency, SignupConsent } from '@/types';
import { authService } from '@/services/auth.service';
import { pb } from '@/lib/pocketbase';
import { readPendingConsent } from '@/utils/consent';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  signup: (email: string, password: string, fullName: string, consent: SignupConsent, currency?: Currency) => Promise<User>;
  acceptTerms: () => Promise<User>;
  refreshUser: () => Promise<User | null>;
  logout: (force?: boolean) => Promise<void>;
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
      } catch {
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

  const signup = useCallback(async (email: string, password: string, fullName: string, consent: SignupConsent, currency?: Currency) => {
    const user = await authService.signup(email, password, fullName, consent, currency);
    setUser(user);
    return user;
  }, []);

  const acceptTerms = useCallback(async () => {
    if (!user) throw new Error('You need to be signed in to accept the Terms.');
    const updated = await authService.acceptTerms(user);
    setUser(updated);
    return updated;
  }, [user]);

  // Retry a queued offline acceptance as soon as the connection returns.
  useEffect(() => {
    if (!user?.id || !readPendingConsent(user.id)) return;
    let active = true;
    const flush = async () => {
      const updated = await authService.flushPendingConsent(user.id);
      if (active && updated) setUser(updated);
    };
    void flush();
    window.addEventListener('online', flush);
    return () => {
      active = false;
      window.removeEventListener('online', flush);
    };
  }, [user?.id]);

  const refreshUser = useCallback(async () => {
    const currentUser = await authService.restoreSession();
    setUser(currentUser);
    return currentUser;
  }, []);

  const logout = useCallback(async (force = false) => {
    await authService.logout(force);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, signup, acceptTerms, refreshUser, logout, isAuthenticated: !!user, isLoading }}>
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