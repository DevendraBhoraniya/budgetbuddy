import { ClientResponseError, type RecordModel } from 'pocketbase';
import { User, Currency, SignupConsent } from '../types';
import { pb } from '@/lib/pocketbase';
import { mapUser } from '@/utils/user';
import { clearOfflineData, isOnline } from '@/lib/db';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';
import { SESSION_KEY, teardownSession } from '@/utils/session';
import { clearPendingConsent, consentFields, readPendingConsent, savePendingConsent, withPendingConsent } from '@/utils/consent';
import { syncService } from './sync.service';

interface SessionData {
  user: User;
  token: string;
}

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

const isTransientFailure = (error: unknown): boolean =>
  !(error instanceof ClientResponseError) || error.status === 0 || error.status >= 500;

// Returns null (and clears the session) when the account is deactivated.
const acceptAuthRecord = async (record: RecordModel): Promise<User | null> => {
  if (record.isActive === false) {
    await teardownSession();
    return null;
  }
  const user = withPendingConsent(mapUser(record));
  persistSession(user);
  return user;
};

export const authService = {
  async signup(
    email: string,
    password: string,
    fullName: string,
    consent: SignupConsent,
    currency: Currency = 'INR'
  ): Promise<User> {
    if (!consent.acceptedTerms || !consent.ageConfirmed) {
      throw new Error('You must confirm you are 18 or older and agree to the Terms and Privacy Policy.');
    }
    // Create user in PocketBase. role/isActive are server-enforced (see
    // pb_hooks) and are deliberately not sent by the client.
    await withTimeout(
      pb.collection('users').create({
        email,
        password,
        passwordConfirm: password,
        name: fullName,
        currency,
        ...consentFields(),
      }),
      REQUEST_TIMEOUT_MS
    );

    // Auto-login after signup
    const authData = await withTimeout(pb.collection('users').authWithPassword(email, password), REQUEST_TIMEOUT_MS);
    const user = await acceptAuthRecord(authData.record);
    if (!user) throw new Error('Your account has been deactivated. Contact an administrator.');
    return user;
  },

  async login(email: string, password: string): Promise<User> {
    if (!email || !password) {
      throw new Error('Email and password are required');
    }

    const authData = await withTimeout(pb.collection('users').authWithPassword(email, password), REQUEST_TIMEOUT_MS);
    const user = await acceptAuthRecord(authData.record);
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
    await teardownSession();
  },

  // Validates the stored auth with the server. Network failures keep the local
  // session usable offline; 401/403 ends it.
  async restoreSession(): Promise<User | null> {
    const session = readStoredSession();
    if (session?.user.isActive === false) {
      await teardownSession();
      return null;
    }
    if (!pb.authStore.isValid && session?.token) {
      pb.authStore.save(session.token, undefined);
    }
    if (!pb.authStore.isValid) {
      await teardownSession();
      return null;
    }
    try {
      const authData = await withTimeout(pb.collection('users').authRefresh(), REQUEST_TIMEOUT_MS);
      return await acceptAuthRecord(authData.record);
    } catch (err) {
      if (isAuthRejection(err)) {
        await teardownSession();
        return null;
      }
      return authService.getCurrentUser();
    }
  },

  getCurrentUser(): User | null {
    const record = pb.authStore.isValid ? pb.authStore.record : null;
    if (record) {
      if (record.isActive === false) {
        void teardownSession();
        return null;
      }
      return withPendingConsent(mapUser(record));
    }
    const session = readStoredSession();
    if (!session?.user) return null;
    if (session.user.isActive === false) {
      void teardownSession();
      return null;
    }
    return pb.authStore.isValid ? withPendingConsent(session.user) : null;
  },

  // Records Terms acceptance. When offline or on a network failure the
  // acceptance is queued locally and flushed on reconnect so the gate is not
  // bypassed but the user is not locked out.
  async acceptTerms(user: User): Promise<User> {
    const fields = consentFields();
    if (isOnline()) {
      try {
        const record = await withTimeout(pb.collection('users').update(user.id, fields), REQUEST_TIMEOUT_MS);
        clearPendingConsent();
        const accepted = mapUser(record);
        persistSession(accepted);
        return accepted;
      } catch (error) {
        if (!isTransientFailure(error)) throw error;
      }
    }
    savePendingConsent(user.id, fields);
    const accepted: User = { ...user, ...fields };
    persistSession(accepted);
    return accepted;
  },

  // Hard-deletes the account and all server data, then discards every local
  // trace: offline outbox, id map, session, query cache and API cache.
  async deleteAccount(): Promise<void> {
    await withTimeout(pb.send('/api/budgetbuddy/delete-account', { method: 'POST' }), REQUEST_TIMEOUT_MS);
    await clearOfflineData();
    await teardownSession();
  },

  // Sends a queued offline acceptance once the server is reachable.
  async flushPendingConsent(userId: string): Promise<User | null> {
    const pending = readPendingConsent(userId);
    if (!pending || !isOnline()) return null;
    try {
      const record = await withTimeout(pb.collection('users').update(userId, pending), REQUEST_TIMEOUT_MS);
      clearPendingConsent();
      const user = mapUser(record);
      persistSession(user);
      return user;
    } catch {
      return null;
    }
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
      await acceptAuthRecord(authData.record);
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
