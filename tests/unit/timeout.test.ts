import { afterEach, describe, expect, it, vi } from 'vitest';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';

const mocks = vi.hoisted(() => ({
  getFullList: vi.fn(),
}));

vi.mock('@/lib/pocketbase', () => ({
  pb: {
    filter: (filter: string) => filter,
    collection: vi.fn(() => ({ getFullList: mocks.getFullList })),
  },
}));

vi.mock('@/lib/db', () => ({
  isOnline: vi.fn(() => true),
}));

vi.mock('@/services/sync.service', () => ({
  syncService: { addToOutbox: vi.fn() },
}));

import { budgetService } from '@/services/budget.service';

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('withTimeout', () => {
  it('resolves the original value and rejects after the timeout', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 50)).resolves.toBe('ok');

    vi.useFakeTimers();
    const pending = withTimeout(new Promise(() => {}), 50);
    const assertion = expect(pending).rejects.toThrow('Request timeout after 50ms');
    await vi.advanceTimersByTimeAsync(50);
    await assertion;
  });

  it('keeps the original rejection', async () => {
    await expect(withTimeout(Promise.reject(new Error('boom')), 50)).rejects.toThrow('boom');
  });

  it('rejects hanging PocketBase service calls with the shared timeout', async () => {
    vi.useFakeTimers();
    mocks.getFullList.mockReturnValueOnce(new Promise(() => {}));

    const pending = budgetService.getAll('user1');
    const assertion = expect(pending).rejects.toThrow(`Request timeout after ${REQUEST_TIMEOUT_MS}ms`);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    await assertion;
  });
});
