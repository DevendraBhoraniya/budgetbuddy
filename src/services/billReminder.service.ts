import { BillReminder } from '../types';
import { pb } from '@/lib/pocketbase';
import { addMonths } from '@/utils/dateHelpers';

const mapRecord = (record: any): BillReminder => ({
  id: record.id,
  userId: record.userId,
  name: record.name,
  amount: record.amount,
  currency: record.currency,
  dueDate: record.dueDate,
  isPaid: record.isPaid,
  repeatMonthly: record.repeatMonthly,
  createdAt: record.created,
});

export const billReminderService = {
  getAll: async (userId: string): Promise<BillReminder[]> => {
    const records = await pb.collection('bill_reminders').getFullList({
      filter: `userId = '${userId}'`,
      sort: 'dueDate',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, name: string, amount: number, dueDate: string, currency: string, repeatMonthly: boolean): Promise<BillReminder> => {
    const record = await pb.collection('bill_reminders').create({
      userId,
      name,
      amount,
      dueDate,
      currency,
      repeatMonthly,
      isPaid: false,
    });
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<BillReminder>): Promise<BillReminder> => {
    const record = await pb.collection('bill_reminders').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    await pb.collection('bill_reminders').delete(id);
  },

  togglePaid: async (id: string): Promise<BillReminder> => {
    const existing = await pb.collection('bill_reminders').getOne(id);
    // Marking a repeating bill paid rolls it forward to the next month instead of staying paid forever.
    const updates = !existing.isPaid && existing.repeatMonthly
      ? { dueDate: addMonths(existing.dueDate, 1) }
      : { isPaid: !existing.isPaid };
    const record = await pb.collection('bill_reminders').update(id, updates);
    return mapRecord(record);
  },
};