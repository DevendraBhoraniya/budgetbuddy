import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  subscribe: vi.fn(),
  invalidateQueries: vi.fn(),
  cleanup: null as null | (() => void),
  online: null as null | (() => void),
  removeListener: vi.fn(),
}));

vi.mock('react', () => ({
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    mocks.cleanup = typeof cleanup === 'function' ? cleanup : null;
  },
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' } }),
}));

vi.mock('@/lib/pocketbase', () => ({
  pb: {
    collection: (name: string) => ({
      subscribe: (_topic: string, callback: (event: { record?: { userId?: string } }) => void) =>
        mocks.subscribe(name, callback),
    }),
  },
}));

import { useRealtime } from '@/hooks/useRealtime';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cleanup = null;
  mocks.online = null;
  const listeners: Record<string, () => void> = {};
  vi.stubGlobal('window', {
    addEventListener: (event: string, handler: () => void) => {
      listeners[event] = handler;
      if (event === 'online') mocks.online = handler;
    },
    removeEventListener: mocks.removeListener,
  });
});

describe('useRealtime', () => {
  it('keeps subscribing other collections when one fails and retries failed ones online', async () => {
    const unsubscribers: Record<string, ReturnType<typeof vi.fn>> = {};
    let transactionAttempts = 0;
    mocks.subscribe.mockImplementation(async (name: string) => {
      if (name === 'transactions' && transactionAttempts++ === 0) {
        throw new Error('realtime unavailable');
      }
      const unsubscribe = vi.fn();
      unsubscribers[name] = unsubscribe;
      return unsubscribe;
    });

    useRealtime();
    await flush();
    await flush();

    expect(mocks.subscribe).toHaveBeenCalledTimes(5);
    expect(Object.keys(unsubscribers).sort()).toEqual(
      ['bill_reminders', 'budgets', 'categories', 'savings_goals'].sort()
    );

    // Already-subscribed collections are not subscribed again on retry.
    mocks.online?.();
    await flush();
    await flush();

    expect(mocks.subscribe).toHaveBeenCalledTimes(6);
    expect(mocks.subscribe.mock.calls.filter(([name]) => name === 'transactions')).toHaveLength(2);
    expect(Object.keys(unsubscribers)).toHaveLength(5);

    mocks.cleanup?.();
    for (const unsubscribe of Object.values(unsubscribers)) {
      expect(unsubscribe).toHaveBeenCalledTimes(1);
    }
  });

  it('unsubscribes a subscription that resolves after cleanup', async () => {
    let resolveSubscribe: ((unsubscribe: () => void) => void) | null = null;
    const lateUnsubscribe = vi.fn();
    mocks.subscribe.mockImplementationOnce(
      () => new Promise((resolve) => { resolveSubscribe = resolve; })
    );
    mocks.subscribe.mockResolvedValue(vi.fn());

    useRealtime();
    mocks.cleanup?.();
    resolveSubscribe?.(lateUnsubscribe);
    await flush();
    await flush();

    expect(lateUnsubscribe).toHaveBeenCalledTimes(1);
    expect(mocks.removeListener).toHaveBeenCalledWith('online', expect.any(Function));
  });

  it('invalidates the matching query key only for the signed-in user', async () => {
    let callback: ((event: { record?: { userId?: string } }) => void) | null = null;
    mocks.subscribe.mockImplementation(async (name: string, cb: typeof callback) => {
      if (name === 'transactions') callback = cb;
      return vi.fn();
    });

    useRealtime();
    await flush();
    await flush();

    callback?.({ record: { userId: 'someone-else' } });
    expect(mocks.invalidateQueries).not.toHaveBeenCalled();
    callback?.({ record: { userId: 'u1' } });
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['transactions'] });
  });
});
