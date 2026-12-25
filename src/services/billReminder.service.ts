import type { RecordModel } from 'pocketbase';
import { BillReminder, Currency } from '../types';
import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';

const mapRecord = (record: RecordModel): BillReminder => ({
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

const nowISO = (): string => new Date().toISOString();

export const billReminderService = {
  getAll: async (userId: string): Promise<BillReminder[]> => {
    const records = await pb.collection('bill_reminders').getFullList({
      filter: pb.filter('userId = {:userId}', { userId }),
      sort: 'dueDate',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, name: string, amount: number, dueDate: string, currency: Currency, repeatMonthly: boolean): Promise<BillReminder> => {
    const data = { userId, name, amount, dueDate, currency, repeatMonthly, isPaid: false };

    if (!isOnline()) {
      const tempId = `temp-${crypto.randomUUID()}`;
      await syncService.addToOutbox('create', 'bill_reminders', { ...data, id: tempId });
      return { ...data, id: tempId, createdAt: nowISO(), updatedAt: nowISO() } as unknown as BillReminder;
    }

    const record = await pb.collection('bill_reminders').create(data);
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<BillReminder>): Promise<BillReminder> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'bill_reminders', { id, ...updates });
      return { ...updates, id, updatedAt: nowISO() } as unknown as BillReminder;
    }

    const record = await pb.collection('bill_reminders').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('delete', 'bill_reminders', { id });
      return;
    }
    await pb.collection('bill_reminders').delete(id);
  },

  togglePaid: async (id: string): Promise<BillReminder> => {
    if (!isOnline()) {
      throw new Error('Cannot toggle bill reminder while offline.');
    }
    const record = await pb.send(`/api/budgetbuddy/bill-reminders/${id}/toggle-paid`, { method: 'POST' });
    return mapRecord(record);
  },
};
