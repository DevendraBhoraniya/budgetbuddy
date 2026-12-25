import type { RecordModel } from 'pocketbase';
import { Currency, SavingsGoal } from '../types';
import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';

const mapRecord = (record: RecordModel): SavingsGoal => ({
  id: record.id,
  userId: record.userId,
  name: record.name,
  targetAmount: record.targetAmount,
  currentAmount: record.currentAmount,
  currency: record.currency,
  targetDate: record.targetDate,
  createdAt: record.created,
});

const nowISO = (): string => new Date().toISOString();

export const savingsGoalService = {
  getAll: async (userId: string): Promise<SavingsGoal[]> => {
    const records = await pb.collection('savings_goals').getFullList({
      filter: pb.filter('userId = {:userId}', { userId }),
      sort: 'targetDate',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, name: string, targetAmount: number, targetDate: string, currency: Currency): Promise<SavingsGoal> => {
    const data = { userId, name, targetAmount, currentAmount: 0, currency, targetDate };

    if (!isOnline()) {
      const tempId = `temp-${crypto.randomUUID()}`;
      await syncService.addToOutbox('create', 'savings_goals', { ...data, id: tempId });
      return { ...data, id: tempId, createdAt: nowISO(), updatedAt: nowISO() } as unknown as SavingsGoal;
    }

    const record = await pb.collection('savings_goals').create(data);
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<SavingsGoal>): Promise<SavingsGoal> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'savings_goals', { id, ...updates });
      return { ...updates, id, updatedAt: nowISO() } as unknown as SavingsGoal;
    }

    const record = await pb.collection('savings_goals').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('delete', 'savings_goals', { id });
      return;
    }
    await pb.collection('savings_goals').delete(id);
  },

  addAmount: async (id: string, amount: number): Promise<SavingsGoal> => {
    if (!isOnline()) {
      throw new Error('Cannot add to savings goal while offline.');
    }
    const record = await pb.send(`/api/budgetbuddy/savings-goals/${id}/add`, { method: 'POST', body: { amount } });
    return mapRecord(record);
  },
};
