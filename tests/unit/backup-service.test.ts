import { describe, expect, it, vi, beforeEach } from 'vitest';
import { backupService } from '@/services/backup.service';
import { categoryService } from '@/services/category.service';
import { budgetService } from '@/services/budget.service';

const mocks = vi.hoisted(() => ({
  downloadBlob: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  getFullList: vi.fn(),
  send: vi.fn(),
  isOnline: vi.fn(),
  syncService: {
    getPendingCount: vi.fn(),
    processOutbox: vi.fn(),
    addToOutbox: vi.fn(),
  },
}));
const mockDownloadBlob = mocks.downloadBlob;
const mockCreate = mocks.create;
const mockDelete = mocks.delete;
const mockGetFullList = mocks.getFullList;
const mockSend = mocks.send;
const mockIsOnline = mocks.isOnline;

vi.mock('@/utils/download', () => ({
  downloadBlob: mocks.downloadBlob,
}));

vi.mock('@/lib/pocketbase', () => ({
  pb: {
    filter: (filter: string, params: Record<string, string>) => {
      let result = filter;
      for (const [key, value] of Object.entries(params)) {
        result = result.replace(new RegExp(`{:${key}}`, 'g'), `'${value}'`);
      }
      return result;
    },
    send: mocks.send,
    collection: vi.fn(() => ({
      create: mocks.create,
      delete: mocks.delete,
      getFullList: mocks.getFullList,
    })),
  },
}));

vi.mock('@/services/sync.service', () => ({
  syncService: mocks.syncService,
}));

vi.mock('@/lib/db', () => ({
  isOnline: mocks.isOnline,
}));

const mockedSyncService = mocks.syncService;
const mockAddToOutbox = mockedSyncService.addToOutbox;

const existingTransaction = {
  id: 'old-tx-1',
  userId: 'attacker',
  type: 'expense',
  amount: 10,
  currency: 'USD',
  categoryId: 'cat1',
  categoryName: 'Food',
  paymentMethod: 'cash',
  note: '',
  date: '2026-01-01',
  isRecurring: false,
  recurrencePattern: 'none',
  recurrenceEndDate: '',
  deletedAt: '',
  parentTransactionId: 'old-tx-1',
  created: '2026-01-01T00:00:00.000Z',
  updated: '2026-01-01T00:00:00.000Z',
};

const backupJson = (collections: Record<string, unknown[]>) =>
  JSON.stringify({
    version: 1,
    exportedAt: '2026-12-24T00:00:00.000Z',
    collections: {
      categories: [],
      transactions: [],
      budgets: [],
      savings_goals: [],
      bill_reminders: [],
      ...collections,
    },
  });

const backupFile = (collections: Record<string, unknown[]>) =>
  new File([backupJson(collections)], 'backup.json', { type: 'application/json' });

beforeEach(() => {
  mockCreate.mockReset();
  mockDelete.mockReset();
  mockGetFullList.mockReset();
  mockSend.mockReset();
  mockDownloadBlob.mockReset();
  mockAddToOutbox.mockReset();
  mockIsOnline.mockReset();
  mockedSyncService.getPendingCount.mockReset();
  mockedSyncService.getPendingCount.mockResolvedValue(0);
  mockedSyncService.processOutbox.mockReset();
  mockedSyncService.processOutbox.mockResolvedValue({ processed: 0, failed: 0, dropped: 0 });
  mockGetFullList.mockResolvedValue([existingTransaction]);
  mockCreate.mockResolvedValue({ ...existingTransaction, id: 'new-tx-1' });
  mockDelete.mockResolvedValue(undefined);
  mockSend.mockResolvedValue({ imported: 1 });
  mockDownloadBlob.mockImplementation(() => undefined);
  mockAddToOutbox.mockResolvedValue('outbox-id-1');
  mockIsOnline.mockReturnValue(true);
});

describe('backup importAll', () => {
  it('downloads a pre-import backup before calling the server import endpoint', async () => {
    await backupService.importAll('user1', backupFile({ transactions: [existingTransaction] }), 'INR');

    expect(mockDownloadBlob).toHaveBeenCalledTimes(1);
    const [, filename] = mockDownloadBlob.mock.calls[0];
    expect(filename).toContain('budgetbuddy-pre-import');
    expect(mockDownloadBlob.mock.invocationCallOrder[0]).toBeLessThan(mockSend.mock.invocationCallOrder[0]);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('sends the planned records to the atomic server endpoint and reports cleared categories', async () => {
    const file = backupFile({
      categories: [{ id: 'catfood', name: 'Food', type: 'expense', color: '#fff', isCustom: false }],
      transactions: [{
        ...existingTransaction,
        id: 'tx-orphan',
        userId: 'user1',
        categoryId: 'missing-category',
        categoryName: 'Food',
      }],
    });

    const result = await backupService.importAll('user1', file, 'INR');

    expect(result.clearedCategoryCount).toBe(1);
    expect(mockSend).toHaveBeenCalledWith('/api/budgetbuddy/import', {
      method: 'POST',
      body: { collections: expect.any(Object) },
    });
    const sent = mockSend.mock.calls[0][1].body.collections as Record<string, Record<string, unknown>[]>;
    expect(sent.transactions[0].categoryId).toBe('');
    expect(sent.transactions[0].categoryName).toBe('Uncategorized');
    expect(sent.categories).toHaveLength(1);
  });

  it('keeps existing data untouched when the server transaction rejects the import', async () => {
    mockSend.mockRejectedValueOnce(new Error('transaction failed midway'));

    try {
      await backupService.importAll('user1', backupFile({ transactions: [existingTransaction] }), 'INR');
      expect.unreachable('import should reject');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain('existing data was not changed');
      expect(message).toContain('pre-import backup');
    }
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('refuses to import while offline changes are still pending', async () => {
    mockedSyncService.getPendingCount.mockResolvedValueOnce(1).mockResolvedValueOnce(1);

    await expect(
      backupService.importAll('user1', backupFile({ transactions: [existingTransaction] }), 'INR')
    ).rejects.toThrow('unsynced offline changes');

    expect(mockDownloadBlob).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });

  describe('offline service support', () => {
    it('category create goes to outbox when offline', async () => {
      mockIsOnline.mockReturnValue(false);
      mockAddToOutbox.mockResolvedValue('outbox-id-1');

      await categoryService.create('user1', 'Food', 'expense', '#ef4444');

      expect(mockAddToOutbox).toHaveBeenCalledWith(
        'create',
        'categories',
        expect.objectContaining({
          id: expect.stringMatching(/^temp-/),
          userId: 'user1',
          name: 'Food',
          type: 'expense',
          color: '#ef4444',
          isCustom: true,
        })
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('budget create goes to outbox when offline', async () => {
      mockIsOnline.mockReturnValue(false);
      mockAddToOutbox.mockResolvedValue('outbox-id-1');

      await budgetService.create('user1', '2026-12', 1000, 'INR');

      expect(mockAddToOutbox).toHaveBeenCalledWith(
        'create',
        'budgets',
        expect.objectContaining({
          id: expect.stringMatching(/^temp-/),
          userId: 'user1',
          month: '2026-12',
          totalLimit: 1000,
          currency: 'INR',
        })
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('category update goes to outbox when offline', async () => {
      mockIsOnline.mockReturnValue(false);
      mockAddToOutbox.mockResolvedValue('outbox-id-1');

      await categoryService.update('temp-abc123', { name: 'Groceries' });

      expect(mockAddToOutbox).toHaveBeenCalledWith(
        'update',
        'categories',
        expect.objectContaining({ id: 'temp-abc123', name: 'Groceries' })
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('category delete goes to outbox as a soft delete when offline', async () => {
      mockIsOnline.mockReturnValue(false);
      mockAddToOutbox.mockResolvedValue('outbox-id-1');

      await categoryService.delete('temp-abc123');

      expect(mockAddToOutbox).toHaveBeenCalledWith(
        'update',
        'categories',
        expect.objectContaining({ id: 'temp-abc123', deletedAt: expect.any(String) })
      );
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('outbox records category create before budget create (replay order)', async () => {
      mockIsOnline.mockReturnValue(false);
      mockAddToOutbox.mockResolvedValue('outbox-id-1');

      await categoryService.create('user1', 'Food', 'expense', '#ef4444');
      await budgetService.create('user1', '2026-12', 1000, 'INR');

      const calls = mockAddToOutbox.mock.calls;
      expect(calls.length).toBe(2);
      expect(calls[0][0]).toBe('create');
      expect(calls[0][1]).toBe('categories');
      expect(calls[1][0]).toBe('create');
      expect(calls[1][1]).toBe('budgets');
    });

    it('category create works online (not in outbox)', async () => {
      mockIsOnline.mockReturnValue(true);
      mockCreate.mockResolvedValue({ id: 'real-id-1', userId: 'user1', name: 'Food', type: 'expense', color: '#ef4444', isCustom: true, created: '2026-12-24T00:00:00.000Z', updated: '2026-12-24T00:00:00.000Z' });

      const result = await categoryService.create('user1', 'Food', 'expense', '#ef4444');

      expect(mockCreate).toHaveBeenCalledTimes(1);
      expect(mockCreate.mock.calls[0][0]).toMatchObject({ name: 'Food', type: 'expense', userId: 'user1' });
      expect(mockAddToOutbox).not.toHaveBeenCalled();
      expect(result.id).toBe('real-id-1');
    });
  });
});
