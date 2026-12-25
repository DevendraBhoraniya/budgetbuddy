import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ClientResponseError } from 'pocketbase';
import { isPermanentSyncError } from '@/utils/sync';
import { syncService } from '@/services/sync.service';
import { pb } from '@/lib/pocketbase';
import { outboxGetAll } from '@/lib/db';

const httpError = (status: number) => new ClientResponseError({ status, data: {} });

const mockGetFullList = vi.fn();
const mockCreate = vi.fn();

vi.mock('@/lib/pocketbase', () => ({
  pb: {
    filter: (filter: string, params: Record<string, string>) => {
      let result = filter;
      for (const [key, value] of Object.entries(params)) {
        result = result.replace(new RegExp(`{:${key}}`, 'g'), `'${value}'`);
      }
      return result;
    },
    collection: vi.fn(() => ({
      create: mockCreate,
      delete: vi.fn(),
      getFullList: mockGetFullList,
      getOne: vi.fn(),
    })),
  },
}));

vi.mock('@/lib/db', () => ({
  outboxAdd: vi.fn(),
  outboxGetAll: vi.fn(() => []),
  outboxRemove: vi.fn(),
  outboxUpdate: vi.fn(),
  idMapGet: vi.fn(),
  idMapSet: vi.fn(),
  isOnline: vi.fn(() => true),
}));

const mockOutboxGetAll = vi.mocked(outboxGetAll);

describe('isPermanentSyncError', () => {
  it('treats 4xx validation and conflict errors as permanent', () => {
    expect(isPermanentSyncError(httpError(400))).toBe(true);
    expect(isPermanentSyncError(httpError(404))).toBe(true);
    expect(isPermanentSyncError(httpError(409))).toBe(true);
    expect(isPermanentSyncError(httpError(422))).toBe(true);
  });

  it('keeps auth, timeout, rate-limit and server errors retryable', () => {
    expect(isPermanentSyncError(httpError(401))).toBe(false);
    expect(isPermanentSyncError(httpError(403))).toBe(false);
    expect(isPermanentSyncError(httpError(408))).toBe(false);
    expect(isPermanentSyncError(httpError(429))).toBe(false);
    expect(isPermanentSyncError(httpError(500))).toBe(false);
    expect(isPermanentSyncError(new Error('offline'))).toBe(false);
  });
});

describe('sync outbox idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetFullList.mockResolvedValue([]);
    mockCreate.mockResolvedValue({ id: 'real-id-1' });
    mockOutboxGetAll.mockResolvedValue([]);
  });

  it('creates a new record when no existing record matches', async () => {
    mockOutboxGetAll.mockResolvedValue([
      {
        id: 'outbox-1',
        type: 'create',
        collection: 'transactions',
        data: {
          userId: 'user1',
          date: '2026-12-24',
          amount: 100,
          currency: 'INR',
          categoryId: 'cat1',
          categoryName: 'Food',
          paymentMethod: 'cash',
          note: '',
          type: 'expense',
          isRecurring: false,
          recurrencePattern: 'none',
          recurrenceEndDate: '',
          parentTransactionId: '',
          deletedAt: '',
          created: '2026-12-24T00:00:00.000Z',
          updated: '2026-12-24T00:00:00.000Z',
        },
        createdAt: '2026-12-24T00:00:00.000Z',
      },
    ]);

    await syncService.processOutbox();

    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('skips create when a matching record already exists', async () => {
    const existingRecord = {
      id: 'existing-id-1',
      userId: 'user1',
      date: '2026-12-24',
      amount: 100,
      currency: 'INR',
      categoryId: 'cat1',
      categoryName: 'Food',
      paymentMethod: 'cash',
      note: '',
      type: 'expense',
      isRecurring: false,
      recurrencePattern: 'none',
      recurrenceEndDate: '',
      parentTransactionId: '',
      deletedAt: '',
      created: '2026-12-24T00:00:00.000Z',
      updated: '2026-12-24T00:00:00.000Z',
    };

    mockGetFullList.mockResolvedValue([existingRecord]);

    mockOutboxGetAll.mockResolvedValue([
      {
        id: 'outbox-1',
        type: 'create',
        collection: 'transactions',
        data: {
          userId: 'user1',
          date: '2026-12-24',
          amount: 100,
          currency: 'INR',
          categoryId: 'cat1',
          categoryName: 'Food',
          paymentMethod: 'cash',
          note: '',
          type: 'expense',
          isRecurring: false,
          recurrencePattern: 'none',
          recurrenceEndDate: '',
          parentTransactionId: '',
          deletedAt: '',
          created: '2026-12-24T00:00:00.000Z',
          updated: '2026-12-24T00:00:00.000Z',
        },
        createdAt: '2026-12-24T00:00:00.000Z',
      },
    ]);

    await syncService.processOutbox();

    expect(mockCreate).not.toHaveBeenCalled();
  });
});
