import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAll: vi.fn(),
  getPage: vi.fn(),
  queryOptions: null as null | { queryFn: () => Promise<unknown> },
}));

vi.mock('react', () => ({
  useCallback: <T>(fn: T) => fn,
}));

vi.mock('@/contexts/CurrencyContext', () => ({
  useCurrency: () => ({ convert: (amount: number) => amount }),
}));

vi.mock('@/services/transaction.service', () => ({
  transactionService: {
    getAll: mocks.getAll,
    getPage: mocks.getPage,
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    restore: vi.fn(),
  },
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryFn: () => Promise<unknown> }) => {
    mocks.queryOptions = options;
    return { data: undefined, isLoading: false, isFetching: false, error: null, refetch: vi.fn() };
  },
  useMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useQueryClient: () => ({
    cancelQueries: vi.fn(),
    getQueryData: vi.fn(),
    setQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
  }),
}));

import { useTransactions } from '@/hooks/useTransactions';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.queryOptions = null;
  mocks.getAll.mockResolvedValue([]);
  mocks.getPage.mockResolvedValue({ items: [], totalItems: 0, totalPages: 0 });
});

describe('useTransactions non-paged filters', () => {
  it('passes search and type through to getAll', async () => {
    const filters = { from: '2026-01-01', before: '2026-02-01', limit: 100, search: 'coffee', type: 'expense' as const };
    useTransactions('u1', filters);
    await mocks.queryOptions!.queryFn();

    expect(mocks.getAll).toHaveBeenCalledWith('u1', filters);
  });

  it('keeps existing callers with only a date range unchanged', async () => {
    useTransactions('u1', { from: '2026-01-01', before: '2026-02-01' });
    await mocks.queryOptions!.queryFn();

    expect(mocks.getAll).toHaveBeenCalledWith('u1', {
      from: '2026-01-01',
      before: '2026-02-01',
      limit: undefined,
      search: undefined,
      type: undefined,
    });
  });

  it('keeps paged queries passing filters to getPage', async () => {
    useTransactions('u1', { search: 'coffee', type: 'expense', page: 2, perPage: 20 });
    await mocks.queryOptions!.queryFn();

    expect(mocks.getPage).toHaveBeenCalledWith('u1', {
      from: undefined,
      before: undefined,
      limit: undefined,
      search: 'coffee',
      type: 'expense',
      page: 2,
      perPage: 20,
    });
    expect(mocks.getAll).not.toHaveBeenCalled();
  });
});
