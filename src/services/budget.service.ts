import type { RecordModel } from 'pocketbase';
import { Budget, Currency } from '../types';
import { pb } from '@/lib/pocketbase';

const mapRecord = (record: RecordModel): Budget => ({
  id: record.id,
  userId: record.userId,
  month: record.month,
  totalLimit: record.totalLimit,
  currency: record.currency,
  categoryId: record.categoryId || undefined,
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

  create: async (userId: string, month: string, totalLimit: number, currency: Currency): Promise<Budget> => {
    const record = await pb.collection('budgets').create({
      userId,
      month,
      totalLimit,
      currency,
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