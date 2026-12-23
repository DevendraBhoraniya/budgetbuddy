import { Currency, SavingsGoal } from '../types';
import { pb } from '@/lib/pocketbase';

const mapRecord = (record: any): SavingsGoal => ({
  id: record.id,
  userId: record.userId,
  name: record.name,
  targetAmount: record.targetAmount,
  currentAmount: record.currentAmount,
  currency: record.currency,
  targetDate: record.targetDate,
  createdAt: record.created,
});

export const savingsGoalService = {
  getAll: async (userId: string): Promise<SavingsGoal[]> => {
    const records = await pb.collection('savings_goals').getFullList({
      filter: `userId = '${userId}'`,
      sort: 'targetDate',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, name: string, targetAmount: number, targetDate: string, currency: Currency): Promise<SavingsGoal> => {
    const record = await pb.collection('savings_goals').create({
      userId,
      name,
      targetAmount,
      currentAmount: 0,
      currency,
      targetDate,
    });
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<SavingsGoal>): Promise<SavingsGoal> => {
    const record = await pb.collection('savings_goals').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    await pb.collection('savings_goals').delete(id);
  },

  addAmount: async (id: string, amount: number): Promise<SavingsGoal> => {
    const existing = await pb.collection('savings_goals').getOne(id);
    const record = await pb.collection('savings_goals').update(id, {
      currentAmount: existing.currentAmount + amount,
    });
    return mapRecord(record);
  },
};