import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ClientResponseError } from 'pocketbase';
import { authService, UnsyncedChangesError } from '@/services/auth.service';
import type { User } from '@/types';

const mocks = vi.hoisted(() => ({
  processOutbox: vi.fn(),
  getPendingCount: vi.fn(),
  clearOfflineData: vi.fn(),
  clearApiCache: vi.fn(),
  queryClear: vi.fn(),
  removeItem: vi.fn(),
  authRefresh: vi.fn(),
  pbSend: vi.fn(),
  isOnline: vi.fn(),
  setItem: vi.fn(),
  getItem: vi.fn(() => null),
  authStore: { clear: vi.fn(), save: vi.fn(), isValid: false, record: null as Record<string, unknown> | null, token: '' },
}));

vi.mock('@/lib/pocketbase', () => ({
  pb: {
    authStore: mocks.authStore,
    collection: vi.fn(() => ({ authRefresh: mocks.authRefresh })),
    send: mocks.pbSend,
  },
}));

vi.mock('@/lib/query', () => ({
  queryClient: { clear: mocks.queryClear },
}));

vi.mock('@/services/sync.service', () => ({
  syncService: {
    processOutbox: mocks.processOutbox,
    getPendingCount: mocks.getPendingCount,
  },
}));

vi.mock('@/lib/db', () => ({
  clearOfflineData: mocks.clearOfflineData,
  isOnline: mocks.isOnline,
}));

vi.mock('@/utils/cache', () => ({
  clearApiCache: mocks.clearApiCache,
}));

vi.mock('@/utils/user', () => ({
  mapUser: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('localStorage', { removeItem: mocks.removeItem, getItem: mocks.getItem, setItem: mocks.setItem });
  mocks.processOutbox.mockResolvedValue({ processed: 0, failed: 0, dropped: 0 });
  mocks.getPendingCount.mockResolvedValue(0);
  mocks.clearOfflineData.mockResolvedValue(undefined);
  mocks.clearApiCache.mockResolvedValue(undefined);
  mocks.authStore.clear.mockImplementation(() => {
    mocks.authStore.isValid = false;
  });
  mocks.authStore.save.mockImplementation(() => {
    mocks.authStore.isValid = true;
  });
  mocks.authStore.isValid = false;
  mocks.authStore.record = null;
  mocks.authStore.token = '';
});

describe('authService.logout', () => {
  it('clears offline data, session and caches when nothing is pending', async () => {
    await authService.logout();

    expect(mocks.processOutbox).toHaveBeenCalledTimes(1);
    expect(mocks.clearOfflineData).toHaveBeenCalledTimes(1);
    expect(mocks.removeItem).toHaveBeenCalledWith('bb_session');
    expect(mocks.authStore.clear).toHaveBeenCalledTimes(1);
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
    expect(mocks.clearApiCache).toHaveBeenCalledTimes(1);
  });

  it('keeps the session and pending data when unsynced changes block logout', async () => {
    mocks.getPendingCount.mockResolvedValue(2);

    await expect(authService.logout()).rejects.toBeInstanceOf(UnsyncedChangesError);

    expect(mocks.clearOfflineData).not.toHaveBeenCalled();
    expect(mocks.removeItem).not.toHaveBeenCalled();
    expect(mocks.authStore.clear).not.toHaveBeenCalled();
    expect(mocks.queryClear).not.toHaveBeenCalled();
    expect(mocks.clearApiCache).not.toHaveBeenCalled();
  });

  it('discards pending data and clears the session on forced logout', async () => {
    mocks.getPendingCount.mockResolvedValue(2);
    mocks.processOutbox.mockRejectedValueOnce(new Error('network down'));

    await authService.logout(true);

    expect(mocks.getPendingCount).not.toHaveBeenCalled();
    expect(mocks.clearOfflineData).toHaveBeenCalledTimes(1);
    expect(mocks.removeItem).toHaveBeenCalledWith('bb_session');
    expect(mocks.authStore.clear).toHaveBeenCalledTimes(1);
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
    expect(mocks.clearApiCache).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when a non-forced logout fails to flush the outbox', async () => {
    mocks.processOutbox.mockRejectedValueOnce(new Error('sync crashed'));

    await expect(authService.logout()).rejects.toThrow('sync crashed');

    expect(mocks.clearOfflineData).not.toHaveBeenCalled();
    expect(mocks.removeItem).not.toHaveBeenCalled();
    expect(mocks.authStore.clear).not.toHaveBeenCalled();
  });

  it('keeps the session when discarding offline data fails', async () => {
    mocks.clearOfflineData.mockRejectedValueOnce(new Error('indexeddb blocked'));

    await expect(authService.logout(true)).rejects.toThrow('indexeddb blocked');

    expect(mocks.removeItem).not.toHaveBeenCalled();
    expect(mocks.authStore.clear).not.toHaveBeenCalled();
    expect(mocks.queryClear).not.toHaveBeenCalled();
  });
});

describe('authService.deleteAccount', () => {
  it('calls the server route, then discards offline data, session and caches', async () => {
    mocks.pbSend.mockResolvedValueOnce({ deleted: true });
    mocks.authStore.isValid = true;

    await authService.deleteAccount();

    expect(mocks.pbSend).toHaveBeenCalledWith('/api/budgetbuddy/delete-account', { method: 'POST' });
    expect(mocks.clearOfflineData).toHaveBeenCalledTimes(1);
    expect(mocks.removeItem).toHaveBeenCalledWith('bb_session');
    expect(mocks.authStore.clear).toHaveBeenCalledTimes(1);
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
    expect(mocks.clearApiCache).toHaveBeenCalledTimes(1);
    // The outbox must be discarded, never synced for a deleted account.
    expect(mocks.processOutbox).not.toHaveBeenCalled();
  });

  it('keeps local data untouched when the server rejects the deletion', async () => {
    mocks.pbSend.mockRejectedValueOnce(new Error('server unavailable'));

    await expect(authService.deleteAccount()).rejects.toThrow('server unavailable');

    expect(mocks.clearOfflineData).not.toHaveBeenCalled();
    expect(mocks.removeItem).not.toHaveBeenCalled();
    expect(mocks.authStore.clear).not.toHaveBeenCalled();
    expect(mocks.queryClear).not.toHaveBeenCalled();
    expect(mocks.clearApiCache).not.toHaveBeenCalled();
  });
});

describe('authService.acceptTerms', () => {
  it('queues the acceptance locally and returns a consented user when offline', async () => {
    mocks.isOnline.mockReturnValue(false);
    const user: User = { id: 'u1', email: 'u@test.local', fullName: 'U', role: 'user', isActive: true, currency: 'INR' };

    const result = await authService.acceptTerms(user);

    expect(result.ageConfirmed).toBe(true);
    expect(result.acceptedTermsVersion).toBe('1.0');
    // Queued for the server (localStorage) rather than sent now, so the user is not blocked.
    expect(mocks.setItem).toHaveBeenCalled();
  });
});

describe('authService session teardown', () => {
  it('clears session, query cache and API cache when restoreSession gets a 401', async () => {
    mocks.authStore.isValid = true;
    mocks.authRefresh.mockRejectedValueOnce(new ClientResponseError({ status: 401 }));

    await expect(authService.restoreSession()).resolves.toBeNull();

    expect(mocks.authStore.clear).toHaveBeenCalledTimes(1);
    expect(mocks.removeItem).toHaveBeenCalledWith('bb_session');
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
    expect(mocks.clearApiCache).toHaveBeenCalledTimes(1);
  });

  it('clears session, query cache and API cache for a deactivated account', async () => {
    mocks.authStore.isValid = true;
    mocks.authRefresh.mockResolvedValueOnce({ record: { id: 'u1', isActive: false } });

    await expect(authService.restoreSession()).resolves.toBeNull();

    expect(mocks.authStore.clear).toHaveBeenCalledTimes(1);
    expect(mocks.removeItem).toHaveBeenCalledWith('bb_session');
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
    expect(mocks.clearApiCache).toHaveBeenCalledTimes(1);
  });

  it('still ends the session when clearing the API cache fails', async () => {
    mocks.authStore.isValid = true;
    mocks.authRefresh.mockRejectedValueOnce(new ClientResponseError({ status: 403 }));
    mocks.clearApiCache.mockRejectedValueOnce(new Error('cache unavailable'));

    await expect(authService.restoreSession()).resolves.toBeNull();

    expect(mocks.authStore.clear).toHaveBeenCalledTimes(1);
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
  });
});
