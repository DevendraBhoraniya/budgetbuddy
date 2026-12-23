import { ClientResponseError, type RecordModel } from 'pocketbase';
import { Budget, Currency } from '../types';
import { pb } from '@/lib/pocketbase';

const mapRecord = (record: RecordModel): Budget => ({
  id: record.id,
  userId: record.userId,
  month: record.month,
  totalLimit: record.totalLimit,
  currency: record.currency,
  categoryId: record.categoryId || undefined,
  categoryLimit: record.categoryLimit,
  alertThreshold: record.alertThreshold,
  createdAt: record.created,
});

export const budgetService = {
  getAll: async (userId: string): Promise<Budget[]> => {
    const records = await pb.collection('budgets').getFullList({
      filter: `userId = '${userId}'`,
      sort: '-month',
    });
    return records.map(mapRecord);
  },

  getForMonth: async (userId: string, month: string): Promise<Budget | undefined> => {
    try {
      const record = await pb.collection('budgets').getFirstListItem(
        pb.filter('userId = {:userId} && month = {:month}', { userId, month })
      );
      return mapRecord(record);
    } catch (err) {
      if (err instanceof ClientResponseError && err.status === 404) return undefined;
      throw err;
    }
  },

  create: async (userId: string, month: string, totalLimit: number, currency: Currency): Promise<Budget> => {
    const record = await pb.collection('budgets').create({
      userId,
      month,
      totalLimit,
      currency,
      alertThreshold: 0.8,
    });
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<Budget>): Promise<Budget> => {
    const record = await pb.collection('budgets').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    await pb.collection('budgets').delete(id);
  },
};