import type { RecordModel } from 'pocketbase';
import { User, Currency } from '../types';
import { pb } from '@/lib/pocketbase';
import { queryClient } from '@/lib/query';
import { mapUser } from '@/utils/user';
import { clearApiCache } from '@/utils/cache';
import { clearOfflineData } from '@/lib/db';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';
import { syncService } from './sync.service';

const SESSION_KEY = 'bb_session';

interface SessionData {
  user: User;
  token: string;
}

const clearSession = () => {
  localStorage.removeItem(SESSION_KEY);
  pb.authStore.clear();
};

export class UnsyncedChangesError extends Error {
  readonly count: number;
  constructor(count: number) {
    super(`You have ${count} unsynced changes. Log out and discard them?`);
    this.name = 'UnsyncedChangesError';
    this.count = count;
  }
}

const persistSession = (user: User) => {
  const session: SessionData = { user, token: pb.authStore.token || '' };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

const readStoredSession = (): SessionData | null => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as SessionData | null;
  } catch {
    return null;
  }
};

const isAuthRejection = (err: unknown): boolean => {
  const status = typeof err === 'object' && err !== null && 'status' in err
    ? (err as { status?: number }).status
    : undefined;
  return status === 401 || status === 403;
};

// Returns null (and clears the session) when the account is deactivated.
const acceptAuthRecord = (record: RecordModel): User | null => {
  if (record.isActive === false) {
    clearSession();
    return null;
  }
  const user = mapUser(record);
  persistSession(user);
  return user;
};

export const authService = {
  async signup(email: string, password: string, fullName: string, currency: Currency = 'INR'): Promise<User> {
    // Create user in PocketBase
    await withTimeout(
      pb.collection('users').create({
        email,
        password,
        passwordConfirm: password,
        name: fullName,
        currency,
        role: 'user',
        isActive: true,
      }),
      REQUEST_TIMEOUT_MS
    );

    // Auto-login after signup
    const authData = await withTimeout(pb.collection('users').authWithPassword(email, password), REQUEST_TIMEOUT_MS);
    const user = acceptAuthRecord(authData.record);
    if (!user) throw new Error('Your account has been deactivated. Contact an administrator.');
    return user;
  },

  async login(email: string, password: string): Promise<User> {
    if (!email || !password) {
      throw new Error('Email and password are required');
    }

    const authData = await withTimeout(pb.collection('users').authWithPassword(email, password), REQUEST_TIMEOUT_MS);
    const user = acceptAuthRecord(authData.record);
    if (!user) {
      throw new Error('Your account has been deactivated. Contact an administrator.');
    }
    return user;
  },

  async logout(force = false): Promise<void> {
    try {
      // Wait for any in-flight sync to finish, then process pending outbox items.
      await syncService.processOutbox();
    } catch (error) {
      // Forced logout discards local changes, so a failed sync must not block it.
      if (!force) throw error;
    }

    if (!force) {
      const pending = await syncService.getPendingCount();
      if (pending > 0) throw new UnsyncedChangesError(pending);
    }

    await clearOfflineData();
    await clearApiCache();
    clearSession();
    queryClient.clear();
  },

  // Validates the stored auth with the server. Network failures keep the local
  // session usable offline; 401/403 ends it.
  async restoreSession(): Promise<User | null> {
    const session = readStoredSession();
    if (session?.user.isActive === false) {
      clearSession();
      return null;
    }
    if (!pb.authStore.isValid && session?.token) {
      pb.authStore.save(session.token, undefined);
    }
    if (!pb.authStore.isValid) {
      clearSession();
      return null;
    }
    try {
      const authData = await withTimeout(pb.collection('users').authRefresh(), REQUEST_TIMEOUT_MS);
      return acceptAuthRecord(authData.record);
    } catch (err) {
      if (isAuthRejection(err)) {
        clearSession();
        return null;
      }
      return authService.getCurrentUser();
    }
  },

  getCurrentUser(): User | null {
    const record = pb.authStore.isValid ? pb.authStore.record : null;
    if (record) {
      if (record.isActive === false) {
        clearSession();
        return null;
      }
      return mapUser(record);
    }
    const session = readStoredSession();
    if (!session?.user) return null;
    if (session.user.isActive === false) {
      clearSession();
      return null;
    }
    return pb.authStore.isValid ? session.user : null;
  },

  async changePassword(userId: string, email: string, currentPassword: string, newPassword: string): Promise<void> {
    await withTimeout(
      pb.collection('users').update(userId, {
        oldPassword: currentPassword,
        password: newPassword,
        passwordConfirm: newPassword,
      }),
      REQUEST_TIMEOUT_MS
    );
    // PocketBase may invalidate the current token after a password change: re-authenticate.
    try {
      const authData = await withTimeout(pb.collection('users').authWithPassword(email, newPassword), REQUEST_TIMEOUT_MS);
      acceptAuthRecord(authData.record);
    } catch {
      // password was changed; the stored session may end on next refresh — surface via login
    }
  },

  async updateAvatar(userId: string, file: File): Promise<User> {
    const formData = new FormData();
    formData.append('avatar', file);
    const record = await withTimeout(pb.collection('users').update(userId, formData), REQUEST_TIMEOUT_MS);
    const user = mapUser(record);
    persistSession(user);
    return user;
  },

  async updateProfile(userId: string, data: { fullName?: string; email?: string; currency?: string }): Promise<User> {
    const record = await withTimeout(
      pb.collection('users').update(userId, {
        ...(data.fullName !== undefined ? { name: data.fullName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.currency !== undefined ? { currency: data.currency } : {}),
      }),
      REQUEST_TIMEOUT_MS
    );
    const authData = await withTimeout(pb.collection('users').authRefresh(), REQUEST_TIMEOUT_MS);
    const user = mapUser(authData.record ?? record);
    persistSession(user);
    return user;
  },
};
