import { describe, expect, it, vi, beforeEach } from 'vitest';
import { authService, UnsyncedChangesError } from '@/services/auth.service';

const mocks = vi.hoisted(() => ({
  processOutbox: vi.fn(),
  getPendingCount: vi.fn(),
  clearOfflineData: vi.fn(),
  clearApiCache: vi.fn(),
  queryClear: vi.fn(),
  authClear: vi.fn(),
  removeItem: vi.fn(),
}));

vi.mock('@/lib/pocketbase', () => ({
  pb: {
    authStore: { clear: mocks.authClear, isValid: false, record: null, token: '' },
    collection: vi.fn(),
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
}));

vi.mock('@/utils/cache', () => ({
  clearApiCache: mocks.clearApiCache,
}));

vi.mock('@/utils/user', () => ({
  mapUser: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('localStorage', { removeItem: mocks.removeItem, getItem: vi.fn(), setItem: vi.fn() });
  mocks.processOutbox.mockResolvedValue({ processed: 0, failed: 0, dropped: 0 });
  mocks.getPendingCount.mockResolvedValue(0);
  mocks.clearOfflineData.mockResolvedValue(undefined);
  mocks.clearApiCache.mockResolvedValue(undefined);
});

describe('authService.logout', () => {
  it('clears offline data, session and caches when nothing is pending', async () => {
    await authService.logout();

    expect(mocks.processOutbox).toHaveBeenCalledTimes(1);
    expect(mocks.clearOfflineData).toHaveBeenCalledTimes(1);
    expect(mocks.removeItem).toHaveBeenCalledWith('bb_session');
    expect(mocks.authClear).toHaveBeenCalledTimes(1);
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
    expect(mocks.clearApiCache).toHaveBeenCalledTimes(1);
  });

  it('keeps the session and pending data when unsynced changes block logout', async () => {
    mocks.getPendingCount.mockResolvedValue(2);

    await expect(authService.logout()).rejects.toBeInstanceOf(UnsyncedChangesError);

    expect(mocks.clearOfflineData).not.toHaveBeenCalled();
    expect(mocks.removeItem).not.toHaveBeenCalled();
    expect(mocks.authClear).not.toHaveBeenCalled();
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
    expect(mocks.authClear).toHaveBeenCalledTimes(1);
    expect(mocks.queryClear).toHaveBeenCalledTimes(1);
    expect(mocks.clearApiCache).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when a non-forced logout fails to flush the outbox', async () => {
    mocks.processOutbox.mockRejectedValueOnce(new Error('sync crashed'));

    await expect(authService.logout()).rejects.toThrow('sync crashed');

    expect(mocks.clearOfflineData).not.toHaveBeenCalled();
    expect(mocks.removeItem).not.toHaveBeenCalled();
    expect(mocks.authClear).not.toHaveBeenCalled();
  });

  it('keeps the session when discarding offline data fails', async () => {
    mocks.clearOfflineData.mockRejectedValueOnce(new Error('indexeddb blocked'));

    await expect(authService.logout(true)).rejects.toThrow('indexeddb blocked');

    expect(mocks.removeItem).not.toHaveBeenCalled();
    expect(mocks.authClear).not.toHaveBeenCalled();
    expect(mocks.queryClear).not.toHaveBeenCalled();
  });
});
