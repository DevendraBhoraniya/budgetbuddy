import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ClientResponseError } from 'pocketbase';
import { isPermanentSyncError, pendingGroups, describePending, offlineEmptyMessage } from '@/utils/sync';
import { syncService } from '@/services/sync.service';
import { outboxAdd, outboxGetAll, outboxRemove, outboxUpdate, idMapSet } from '@/lib/db';

const httpError = (status: number) => new ClientResponseError({ status, data: {} });

const duplicateClientIdError = () =>
  new ClientResponseError({
    status: 400,
    response: { data: { clientId: { code: 'validation_not_unique', message: 'The value must be unique.' } } },
  });

const mockGetFullList = vi.fn();
const mockGetFirstListItem = vi.fn();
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
      getFirstListItem: mockGetFirstListItem,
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
const mockedOutboxAdd = vi.mocked(outboxAdd);
const mockOutboxRemove = vi.mocked(outboxRemove);
const mockOutboxUpdate = vi.mocked(outboxUpdate);
const mockIdMapSet = vi.mocked(idMapSet);

const transactionData = (overrides: Record<string, unknown> = {}) => ({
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
  ...overrides,
});

const outboxCreate = (id: string, data: Record<string, unknown>) => ({
  id,
  type: 'create' as const,
  collection: 'transactions',
  data,
  createdAt: '2026-12-24T00:00:00.000Z',
});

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

describe('pending sync descriptions', () => {
  const item = (collection: string) => ({
    id: `${collection}-1`,
    type: 'create' as const,
    collection,
    data: {},
    createdAt: '2026-12-24T00:00:00.000Z',
  });

  it('groups pending changes by collection with singular and plural labels', () => {
    const groups = pendingGroups([
      item('transactions'),
      item('transactions'),
      item('budgets'),
      item('savings_goals'),
    ]);

    expect(groups).toEqual([
      { collection: 'transactions', label: 'transactions', count: 2 },
      { collection: 'budgets', label: 'budget', count: 1 },
      { collection: 'savings_goals', label: 'savings goal', count: 1 },
    ]);
    expect(describePending([item('transactions'), item('bill_reminders')]))
      .toBe('1 transaction, 1 bill reminder');
    expect(describePending([])).toBe('');
  });

  it('falls back to a readable label for unknown collections', () => {
    expect(describePending([item('custom_items'), item('custom_items')])).toBe('2 custom items');
  });

  it('phrases the offline empty message with the data name', () => {
    expect(offlineEmptyMessage('transactions')).toBe('Device is offline — no saved transactions on this device');
  });
});

describe('sync outbox idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetFullList.mockResolvedValue([]);
    mockGetFirstListItem.mockRejectedValue(httpError(404));
    mockCreate.mockResolvedValue({ id: 'real-id-1' });
    mockOutboxGetAll.mockResolvedValue([]);
    mockedOutboxAdd.mockResolvedValue('outbox-1');
  });

  it('creates a new record with its clientId when no matching clientId exists', async () => {
    mockOutboxGetAll.mockResolvedValue([
      outboxCreate('outbox-1', { ...transactionData(), id: 'temp-1', clientId: 'client-1' }),
    ]);

    await syncService.processOutbox();

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ clientId: 'client-1' });
    expect(mockIdMapSet).toHaveBeenCalledWith('temp-1', 'real-id-1');
    expect(mockOutboxRemove).toHaveBeenCalledWith('outbox-1');
  });

  it('syncs two identical offline creates as two records', async () => {
    mockCreate
      .mockResolvedValueOnce({ id: 'real-1' })
      .mockResolvedValueOnce({ id: 'real-2' });
    mockOutboxGetAll.mockResolvedValue([
      outboxCreate('outbox-1', { ...transactionData(), id: 'temp-1', clientId: 'client-1' }),
      outboxCreate('outbox-2', { ...transactionData(), id: 'temp-2', clientId: 'client-2' }),
    ]);

    await syncService.processOutbox();

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockGetFullList).not.toHaveBeenCalled();
    expect(mockIdMapSet).toHaveBeenCalledWith('temp-1', 'real-1');
    expect(mockIdMapSet).toHaveBeenCalledWith('temp-2', 'real-2');
    expect(mockOutboxRemove).toHaveBeenCalledWith('outbox-1');
    expect(mockOutboxRemove).toHaveBeenCalledWith('outbox-2');
  });

  it('replaying the same outbox item twice produces one record', async () => {
    const item = outboxCreate('outbox-1', { ...transactionData(), id: 'temp-1', clientId: 'client-replay' });
    mockOutboxGetAll.mockResolvedValue([item]);
    mockCreate.mockResolvedValueOnce({ id: 'real-1' });

    await syncService.processOutbox();

    // Same item delivered again because the first response was lost.
    mockOutboxGetAll.mockResolvedValue([item]);
    mockCreate.mockRejectedValueOnce(duplicateClientIdError());
    mockGetFirstListItem.mockResolvedValueOnce({ id: 'real-1', clientId: 'client-replay' });

    await syncService.processOutbox();

    expect(mockGetFullList).not.toHaveBeenCalled();
    expect(mockGetFirstListItem).toHaveBeenCalledTimes(1);
    expect(mockGetFirstListItem.mock.calls[0][0]).toContain("clientId = 'client-replay'");
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockIdMapSet).toHaveBeenCalledWith('temp-1', 'real-1');
    expect(mockOutboxRemove).toHaveBeenCalledTimes(2);
  });

  it('does not treat a duplicate error on another field as an already-synced clientId', async () => {
    mockOutboxGetAll.mockResolvedValue([
      outboxCreate('outbox-1', { ...transactionData(), id: 'temp-1', clientId: 'client-1' }),
    ]);
    mockCreate.mockRejectedValueOnce(
      new ClientResponseError({ status: 400, response: { data: { amount: { code: 'validation_not_unique' } } } })
    );

    const summary = await syncService.processOutbox();

    expect(mockGetFirstListItem).not.toHaveBeenCalled();
    expect(summary.dropped).toBe(1);
  });

  it('never matches a soft-deleted row with identical fields', async () => {
    const softDeleted = { ...transactionData({ id: 'deleted-tx', deletedAt: '2026-12-24T01:00:00.000Z' }) };
    mockGetFullList.mockResolvedValue([softDeleted]);
    mockOutboxGetAll.mockResolvedValue([
      outboxCreate('outbox-1', { ...transactionData(), id: 'temp-1', clientId: 'client-new' }),
    ]);

    await syncService.processOutbox();

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockGetFullList).not.toHaveBeenCalled();
    expect(mockIdMapSet).toHaveBeenCalledWith('temp-1', 'real-id-1');
  });

  it('syncs legacy outbox items without a clientId by generating and persisting one on replay', async () => {
    const legacyData = transactionData();
    mockOutboxGetAll.mockResolvedValue([outboxCreate('outbox-1', { ...legacyData, id: 'temp-1' })]);

    await syncService.processOutbox();

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const sent = mockCreate.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.clientId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    const persisted = mockOutboxUpdate.mock.calls[0][0] as { id: string; data: Record<string, unknown> };
    expect(persisted.id).toBe('outbox-1');
    expect(persisted.data.clientId).toBe(sent.clientId);
    expect(mockIdMapSet).toHaveBeenCalledWith('temp-1', 'real-id-1');
  });

  it('keeps a duplicate create queued for retry when the clientId lookup fails transiently', async () => {
    mockOutboxGetAll.mockResolvedValue([
      outboxCreate('outbox-1', { ...transactionData(), id: 'temp-1', clientId: 'client-1' }),
    ]);
    mockCreate.mockRejectedValueOnce(duplicateClientIdError());
    mockGetFirstListItem.mockRejectedValueOnce(new Error('network timeout'));

    const summary = await syncService.processOutbox();

    expect(summary.failed).toBe(1);
    expect(summary.dropped).toBe(0);
    expect(mockOutboxRemove).not.toHaveBeenCalled();
    expect(mockOutboxUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'outbox-1', attempts: 1 })
    );
  });

  it('generates a clientId for each transaction create added to the outbox', async () => {
    await syncService.addToOutbox('create', 'transactions', transactionData());
    await syncService.addToOutbox('create', 'transactions', transactionData());
    await syncService.addToOutbox('create', 'categories', { name: 'Food' });

    const first = mockedOutboxAdd.mock.calls[0][0].data as Record<string, unknown>;
    const second = mockedOutboxAdd.mock.calls[1][0].data as Record<string, unknown>;
    const category = mockedOutboxAdd.mock.calls[2][0].data as Record<string, unknown>;
    expect(typeof first.clientId).toBe('string');
    expect(first.clientId).not.toBe(second.clientId);
    expect(category).not.toHaveProperty('clientId');
  });
});
