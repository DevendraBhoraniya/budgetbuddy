import { ClientResponseError } from 'pocketbase';
import { Transaction, RecurrencePattern } from '../types';
import { pb } from '@/lib/pocketbase';

const CATCHUP_DAYS = 366;
const CREATE_CONCURRENCY = 6;

const dateOnly = (date: string): string => date.slice(0, 10);

const addDays = (date: string, days: number): string => {
  const value = new Date(`${dateOnly(date)}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const addMonths = (date: string, months: number): string => {
  const value = new Date(`${dateOnly(date)}T00:00:00Z`);
  const day = value.getUTCDate();
  value.setUTCDate(1);
  value.setUTCMonth(value.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0)).getUTCDate();
  value.setUTCDate(Math.min(day, lastDay));
  return value.toISOString().slice(0, 10);
};

const getNextDate = (date: string, pattern: RecurrencePattern): string => {
  switch (pattern) {
    case 'daily': return addDays(date, 1);
    case 'weekly': return addDays(date, 7);
    case 'monthly': return addMonths(date, 1);
    case 'yearly': return addMonths(date, 12);
    default: return date;
  }
};

const mapRecord = (record: any): Transaction => ({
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
  createdAt: record.created,
  updatedAt: record.updated,
  deletedAt: record.deletedAt || undefined,
});

const fetchUserTransactions = async (userId: string, includeDeleted = false): Promise<Transaction[]> => {
  const records = await pb.collection('transactions').getFullList({
    filter: includeDeleted
      ? `userId = '${userId}'`
      : `userId = '${userId}' && deletedAt = ''`,
    sort: 'date',
  });
  return records.map(mapRecord);
};

const generations = new Map<string, Promise<Transaction[]>>();

const isDuplicateInstance = (error: unknown): boolean =>
  error instanceof ClientResponseError &&
  error.status === 400 &&
  JSON.stringify(error.response ?? {}).toLowerCase().includes('unique');

const createInstance = async (data: Record<string, unknown>): Promise<Transaction | null> => {
  try {
    return mapRecord(await pb.collection('transactions').create(data));
  } catch (error) {
    if (isDuplicateInstance(error)) return null;
    throw error;
  }
};

const createInChunks = async (records: Record<string, unknown>[]): Promise<Transaction[]> => {
  const created: Transaction[] = [];
  for (let i = 0; i < records.length; i += CREATE_CONCURRENCY) {
    const chunk = await Promise.all(records.slice(i, i + CREATE_CONCURRENCY).map(createInstance));
    for (const record of chunk) if (record) created.push(record);
  }
  return created;
};

const generateInstancesForUser = async (userId: string): Promise<Transaction[]> => {
  // Soft-deleted instances count as existing so deleted occurrences are not recreated.
  const all = await fetchUserTransactions(userId, true);
  const templates = all.filter((t) => t.isRecurring && !t.deletedAt);
  const pending: Record<string, unknown>[] = [];
  const today = new Date().toISOString().slice(0, 10);
  const windowStart = addDays(today, -CATCHUP_DAYS);

  for (const template of templates) {
    if (template.recurrencePattern === 'none') continue;

    const existingDates = new Set(
      all.filter((t) => t.parentTransactionId === template.id).map((t) => dateOnly(t.date))
    );
    const endDate = template.recurrenceEndDate ? dateOnly(template.recurrenceEndDate) : '';
    const lastDate = endDate && endDate < today ? endDate : today;
    let currentDate = dateOnly(template.date);

    while (true) {
      const nextDate = getNextDate(currentDate, template.recurrencePattern);
      if (!nextDate || nextDate <= currentDate || nextDate > lastDate) break;

      if (nextDate >= windowStart && !existingDates.has(nextDate)) {
        pending.push({
          userId,
          type: template.type,
          amount: template.amount,
          currency: template.currency,
          categoryId: template.categoryId,
          categoryName: template.categoryName,
          paymentMethod: template.paymentMethod,
          note: template.note,
          date: nextDate,
          isRecurring: false,
          recurrencePattern: 'none',
          recurrenceEndDate: '',
          parentTransactionId: template.id,
        });
      }
      currentDate = nextDate;
    }
  }

  return createInChunks(pending);
};

export const recurringService = {
  getAll: async (userId: string): Promise<Transaction[]> => fetchUserTransactions(userId),

  create: async (userId: string, input: {
    type: 'income' | 'expense';
    amount: number;
    currency: string;
    categoryId: string;
    categoryName: string;
    paymentMethod: string;
    note: string;
    date: string;
    recurrencePattern: RecurrencePattern;
    recurrenceEndDate?: string;
  }): Promise<Transaction> => {
    const record = await pb.collection('transactions').create({
      userId,
      type: input.type,
      amount: input.amount,
      currency: input.currency,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      paymentMethod: input.paymentMethod,
      note: input.note,
      date: input.date,
      isRecurring: true,
      recurrencePattern: input.recurrencePattern,
      recurrenceEndDate: input.recurrenceEndDate || '',
      parentTransactionId: '',
    });
    return mapRecord(record);
  },

  generateInstances: (userId: string): Promise<Transaction[]> => {
    const inFlight = generations.get(userId);
    if (inFlight) return inFlight;
    const run = generateInstancesForUser(userId).finally(() => generations.delete(userId));
    generations.set(userId, run);
    return run;
  },

  delete: async (userId: string, id: string): Promise<void> => {
    await pb.collection('transactions').getFirstListItem(
      `id = '${id}' && userId = '${userId}' && deletedAt = ''`
    );
    const instances = await pb.collection('transactions').getFullList({
      filter: `parentTransactionId = '${id}' && userId = '${userId}' && deletedAt = ''`,
    });
    const deletedAt = new Date().toISOString();
    await Promise.all(
      [id, ...instances.map((instance) => instance.id)].map((recordId) =>
        pb.collection('transactions').update(recordId, { deletedAt })
      )
    );
  },
};