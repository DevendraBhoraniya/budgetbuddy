import { describe, expect, it, vi, beforeEach } from 'vitest';
import { backupService } from '@/services/backup.service';
import { pb } from '@/lib/pocketbase';
import { syncService } from '@/services/sync.service';
import { downloadBlob } from '@/utils/download';

const mockDownloadBlob = downloadBlob as unknown as ReturnType<typeof vi.fn>;
const mockCreate = vi.fn();
const mockDelete = vi.fn();
const mockGetFullList = vi.fn();

vi.mock('@/utils/download', () => ({
  downloadBlob: vi.fn(),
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
    collection: vi.fn(() => ({
      create: mockCreate,
      delete: mockDelete,
      getFullList: mockGetFullList,
    })),
  },
}));

vi.mock('@/services/sync.service', () => ({
  syncService: {
    getPendingCount: vi.fn(),
    processOutbox: vi.fn(),
  },
}));

import { syncService as mockedSyncService } from '@/services/sync.service';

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

beforeEach(() => {
  mockCreate.mockReset();
  mockDelete.mockReset();
  mockGetFullList.mockReset();
  mockDownloadBlob.mockReset();
  mockedSyncService.getPendingCount.mockResolvedValue(0);
  mockedSyncService.processOutbox.mockResolvedValue({ processed: 0, failed: 0, dropped: 0 });
  mockGetFullList.mockResolvedValue([existingTransaction]);
  mockCreate.mockResolvedValue({ ...existingTransaction, id: 'new-tx-1' });
  mockDelete.mockResolvedValue(undefined);
  mockDownloadBlob.mockImplementation(() => undefined);
});

describe('backup importAll failure rollback', () => {
  it('downloads a pre-import backup before any writes', async () => {
    const file = new File(
      [backupJson({ transactions: [existingTransaction] })],
      'backup.json',
      { type: 'application/json' }
    );

    await backupService.importAll('user1', file, 'INR');

    expect(mockDownloadBlob).toHaveBeenCalledTimes(1);
    const [, filename] = mockDownloadBlob.mock.calls[0];
    expect(filename).toContain('budgetbuddy-pre-import');
  });

  it('rolls back created records when deletion fails, leaving no duplicates', async () => {
    mockDelete.mockRejectedValueOnce(new Error('delete failed'));

    const file = new File(
      [backupJson({ transactions: [existingTransaction] })],
      'backup.json',
      { type: 'application/json' }
    );

    await expect(backupService.importAll('user1', file, 'INR')).rejects.toThrow();

    // Rollback should have deleted the newly created record
    expect(mockDelete).toHaveBeenCalledWith('new-tx-1');
  });

  it('error message does not tell user to import the same file again', async () => {
    mockDelete.mockRejectedValueOnce(new Error('delete failed'));

    const file = new File(
      [backupJson({ transactions: [existingTransaction] })],
      'backup.json',
      { type: 'application/json' }
    );

    try {
      await backupService.importAll('user1', file, 'INR');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      expect(message).not.toContain('import the same file again');
      expect(message).toContain('pre-import backup');
    }
  });

  it('rolls back new records when creation fails midway', async () => {
    // First create succeeds, second fails
    mockCreate.mockResolvedValueOnce({ ...existingTransaction, id: 'new-tx-1' });
    mockCreate.mockRejectedValueOnce(new Error('create failed'));

    const file = new File(
      [backupJson({
        transactions: [existingTransaction, { ...existingTransaction, id: 'tx-old-2', amount: 20 }],
      })],
      'backup.json',
      { type: 'application/json' }
    );

    await expect(backupService.importAll('user1', file, 'INR')).rejects.toThrow();

    // Rollback should delete the newly created record
    expect(mockDelete).toHaveBeenCalledWith('new-tx-1');
  });

  it('error message references pre-import backup when cleanup fails', async () => {
    // All import creates succeed, deletion fails (triggers rollback)
    mockCreate.mockResolvedValue({ id: 'new-tx-1', ...existingTransaction });
    mockDelete.mockRejectedValueOnce(new Error('delete failed'));

    const file = new File(
      [backupJson({ transactions: [existingTransaction] })],
      'backup.json',
      { type: 'application/json' }
    );

    try {
      await backupService.importAll('user1', file, 'INR');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      expect(message).toContain('pre-import backup');
      expect(message).not.toContain('import the same file again');
    }
  });
});
