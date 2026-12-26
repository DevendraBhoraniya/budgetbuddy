import type { RecordModel } from 'pocketbase';
import type { Transaction } from '@/types';

export const mapTransactionRecord = (record: RecordModel): Transaction => ({
  id: record.id,
  userId: record.userId,
  type: record.type,
  amount: record.amount,
  currency: record.currency,
  categoryId: record.categoryId,
  categoryName: record.categoryName,
  paymentMethod: record.paymentMethod,
  note: record.note,
  date: record.date,
  isRecurring: record.isRecurring,
  recurrencePattern: record.recurrencePattern,
  recurrenceEndDate: record.recurrenceEndDate || undefined,
  parentTransactionId: record.parentTransactionId || undefined,
  clientId: record.clientId || undefined,
  createdAt: record.created,
  updatedAt: record.updated,
  deletedAt: record.deletedAt || undefined,
});
