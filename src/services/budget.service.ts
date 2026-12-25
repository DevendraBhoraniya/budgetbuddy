import type { RecordModel } from 'pocketbase';
import { Budget, Currency, DEFAULT_ALERT_THRESHOLD } from '../types';
import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';

const mapRecord = (record: RecordModel): Budget => ({
  id: record.id,
  userId: record.userId,
  month: record.month,
  totalLimit: record.totalLimit,
  currency: record.currency,
  categoryId: record.categoryId || undefined,
  alertThreshold: record.alertThreshold ?? DEFAULT_ALERT_THRESHOLD,
  createdAt: record.created,
});

const nowISO = (): string => new Date().toISOString();

export const budgetService = {
  getAll: async (userId: string): Promise<Budget[]> => {
    const records = await pb.collection('budgets').getFullList({
      filter: pb.filter('userId = {:userId}', { userId }),
      sort: '-month',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, month: string, totalLimit: number, currency: Currency): Promise<Budget> => {
    const data = { userId, month, totalLimit, currency, alertThreshold: DEFAULT_ALERT_THRESHOLD };

    if (!isOnline()) {
      const tempId = `temp-${crypto.randomUUID()}`;
      await syncService.addToOutbox('create', 'budgets', { ...data, id: tempId });
      return { ...data, id: tempId, createdAt: nowISO(), updatedAt: nowISO() } as unknown as Budget;
    }

    const record = await pb.collection('budgets').create(data);
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<Budget>): Promise<Budget> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'budgets', { id, ...updates });
      return { ...updates, id, updatedAt: nowISO() } as unknown as Budget;
    }

    const record = await pb.collection('budgets').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('delete', 'budgets', { id });
      return;
    }
    await pb.collection('budgets').delete(id);
  },
};
