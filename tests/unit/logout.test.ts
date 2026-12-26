import { describe, expect, it, vi, beforeEach } from 'vitest';
import { logoutWithConfirm } from '@/utils/logout';

const mocks = vi.hoisted(() => {
  class FakeUnsyncedChangesError extends Error {}
  return {
    FakeUnsyncedChangesError,
    toastError: vi.fn(),
  };
});

vi.mock('@/services/auth.service', () => ({
  UnsyncedChangesError: mocks.FakeUnsyncedChangesError,
}));

vi.mock('@/components/overlays/toast-provider', () => ({
  Toast: { error: mocks.toastError },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { confirm: vi.fn() });
});

describe('logoutWithConfirm', () => {
  it('logs out without prompting when nothing is pending', async () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    expect(await logoutWithConfirm(logout)).toBe(true);
    expect(logout).toHaveBeenCalledWith();
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it('prompts and forces logout when unsynced changes remain', async () => {
    const logout = vi.fn()
      .mockRejectedValueOnce(new mocks.FakeUnsyncedChangesError('2 unsynced changes'))
      .mockResolvedValueOnce(undefined);
    vi.mocked(window.confirm).mockReturnValue(true);

    expect(await logoutWithConfirm(logout)).toBe(true);
    expect(window.confirm).toHaveBeenCalledWith('2 unsynced changes');
    expect(logout).toHaveBeenLastCalledWith(true);
  });

  it('stays logged in when the discard prompt is declined', async () => {
    const logout = vi.fn().mockRejectedValueOnce(new mocks.FakeUnsyncedChangesError('2 unsynced changes'));
    vi.mocked(window.confirm).mockReturnValue(false);

    expect(await logoutWithConfirm(logout)).toBe(false);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('shows errors and reports failure', async () => {
    const logout = vi.fn().mockRejectedValueOnce(new Error('sync crashed'));
    expect(await logoutWithConfirm(logout)).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith('sync crashed');
  });
});
