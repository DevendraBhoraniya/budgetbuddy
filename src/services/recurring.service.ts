import { ClientResponseError } from 'pocketbase';
import { Currency, PaymentMethod, Transaction, RecurrencePattern } from '../types';
import { pb } from '@/lib/pocketbase';
import { isOnline } from '@/lib/db';
import { todayISO } from '@/utils/dateHelpers';
import { addDays, getNextDate } from '@/utils/recurring';
import { mapTransactionRecord } from '@/utils/transaction';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';

const CATCHUP_DAYS = 366;
const CREATE_CONCURRENCY = 5;

const dateOnly = (date: string): string => date.slice(0, 10);

const generations = new Map<string, Promise<Transaction[]>>();

const isDuplicateInstance = (error: unknown): boolean =>
  error instanceof ClientResponseError &&
  error.status === 400 &&
  JSON.stringify(error.response ?? {}).toLowerCase().includes('unique');

const createInstance = async (data: Record<string, unknown>): Promise<Transaction | null> => {
  try {
    // requestKey: null allows bounded parallel creates without SDK auto-cancellation.
    return mapTransactionRecord(await withTimeout(pb.collection('transactions').create(data, { requestKey: null }), REQUEST_TIMEOUT_MS));
  } catch (error) {
    if (isDuplicateInstance(error)) return null;
    throw error;
  }
};

const createInChunks = async (records: Record<string, unknown>[]): Promise<{ created: Transaction[]; failed: number; firstError?: unknown }> => {
  const results: (Transaction | null)[] = new Array(records.length).fill(null);
  let failed = 0;
  let firstError: unknown;
  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < records.length) {
      const index = cursor++;
      try {
        results[index] = await createInstance(records[index]);
      } catch (error) {
        failed++;
        firstError ??= error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CREATE_CONCURRENCY, records.length) }, worker));
  return { created: results.filter((record): record is Transaction => record !== null), failed, firstError };
};

const generateInstancesForUser = async (userId: string): Promise<Transaction[]> => {
  // Offline generation would fail one request per instance; wait for reconnect.
  if (!isOnline()) return [];
  const today = todayISO();
  const windowStart = addDays(today, -CATCHUP_DAYS);
  const templates = (
    await withTimeout(
      pb.collection('transactions').getFullList({
        filter: pb.filter("userId = {:userId} && deletedAt = '' && isRecurring = true", { userId }),
        sort: 'date',
      }),
      REQUEST_TIMEOUT_MS
    )
  ).map(mapTransactionRecord);
  // Soft-deleted instances in the generation window count as existing so deleted occurrences are not recreated.
  const instances = await withTimeout(
    pb.collection('transactions').getFullList({
      filter: pb.filter("userId = {:userId} && parentTransactionId != '' && date >= {:windowStart} && date <= {:today}", { userId, windowStart, today }),
      fields: 'id,parentTransactionId,date',
    }),
    REQUEST_TIMEOUT_MS
  );
  const existingByTemplate = new Map<string, Set<string>>();
  for (const instance of instances) {
    const parentId = instance.parentTransactionId as string;
    if (!existingByTemplate.has(parentId)) existingByTemplate.set(parentId, new Set());
    existingByTemplate.get(parentId)?.add(dateOnly(instance.date as string));
  }
  const pending: Record<string, unknown>[] = [];

  for (const template of templates) {
    if (template.recurrencePattern === 'none') continue;

    const existingDates = existingByTemplate.get(template.id) ?? new Set<string>();
    const endDate = template.recurrenceEndDate ? dateOnly(template.recurrenceEndDate) : '';
    const lastDate = endDate && endDate < today ? endDate : today;
    const templateDate = dateOnly(template.date);

    // Skip templates whose first occurrence is in the future.
    if (templateDate > today) continue;

    // First occurrence: the template date itself (if <= lastDate and not already existing)
    if (templateDate <= lastDate && templateDate >= windowStart && !existingDates.has(templateDate)) {
      pending.push({
        userId,
        type: template.type,
        amount: template.amount,
        currency: template.currency,
        categoryId: template.categoryId,
        categoryName: template.categoryName,
        paymentMethod: template.paymentMethod,
        note: template.note,
        date: templateDate,
        isRecurring: false,
        recurrencePattern: 'none',
        recurrenceEndDate: '',
        parentTransactionId: template.id,
      });
      existingDates.add(templateDate);
    }

    // Subsequent occurrences
    let currentDate = templateDate;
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
        existingDates.add(nextDate);
      }
      currentDate = nextDate;
    }
  }

  const { created, failed, firstError } = await createInChunks(pending);
  if (failed > 0) {
    const detail = firstError instanceof Error ? ` ${firstError.message}` : '';
    throw new Error(`${failed} recurring transaction${failed === 1 ? '' : 's'} could not be generated.${detail} Please try again.`);
  }
  return created;
};

export const recurringService = {
  getAll: async (userId: string): Promise<Transaction[]> => {
    const today = todayISO();
    const windowStart = addDays(today, -CATCHUP_DAYS);
    const windowEnd = addDays(today, CATCHUP_DAYS);
    const [templates, instances] = await Promise.all([
      withTimeout(
        pb.collection('transactions').getFullList({
          filter: pb.filter("userId = {:userId} && deletedAt = '' && isRecurring = true", { userId }),
          sort: 'date',
        }),
        REQUEST_TIMEOUT_MS
      ),
      withTimeout(
        pb.collection('transactions').getFullList({
          filter: pb.filter("userId = {:userId} && deletedAt = '' && parentTransactionId != '' && date >= {:windowStart} && date <= {:windowEnd}", { userId, windowStart, windowEnd }),
        }),
        REQUEST_TIMEOUT_MS
      ),
    ]);
    return [...templates.map(mapTransactionRecord), ...instances.map(mapTransactionRecord)];
  },

  create: async (userId: string, input: {
    type: 'income' | 'expense';
    amount: number;
    currency: Currency;
    categoryId: string;
    categoryName: string;
    paymentMethod: PaymentMethod;
    note: string;
    date: string;
    recurrencePattern: RecurrencePattern;
    recurrenceEndDate?: string;
  }): Promise<Transaction> => {
    try {
      const record = await withTimeout(
        pb.collection('transactions').create({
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
        }),
        REQUEST_TIMEOUT_MS
      );
      return mapTransactionRecord(record);
    } catch (error) {
      const detail = error instanceof ClientResponseError ? error.response?.message : '';
      throw new Error(`Failed to create recurring transaction${detail ? ': ' + detail : ''}`);
    }
  },

  generateInstances: (userId: string): Promise<Transaction[]> => {
    const inFlight = generations.get(userId);
    if (inFlight) return inFlight;
    const run = generateInstancesForUser(userId).finally(() => generations.delete(userId));
    generations.set(userId, run);
    return run;
  },

  delete: async (userId: string, id: string): Promise<string> => {
    const filterStr = "id = {:id} && userId = {:userId} && deletedAt = ''";
    await withTimeout(pb.collection('transactions').getFirstListItem(pb.filter(filterStr, { id, userId })), REQUEST_TIMEOUT_MS);
    const instances = await withTimeout(
      pb.collection('transactions').getFullList({
        filter: pb.filter("parentTransactionId = {:id} && userId = {:userId} && deletedAt = ''", { id, userId }),
      }),
      REQUEST_TIMEOUT_MS
    );
    const deletedAt = new Date().toISOString();
    const updated = await Promise.all(
      [id, ...instances.map((instance) => instance.id)].map((recordId) =>
        withTimeout(pb.collection('transactions').update(recordId, { deletedAt }), REQUEST_TIMEOUT_MS)
      )
    );
    // Return the persisted timestamp format so restore's equality filter matches.
    return updated[0].deletedAt || deletedAt;
  },

  restore: async (userId: string, id: string, deletedAt: string): Promise<void> => {
    const filter = pb.filter(
      "userId = {:userId} && deletedAt = {:deletedAt} && (id = {:id} || parentTransactionId = {:id})",
      { userId, id, deletedAt }
    );
    const records = await withTimeout(
      pb.collection('transactions').getFullList({ filter, fields: 'id' }),
      REQUEST_TIMEOUT_MS
    );
    await Promise.all(
      records.map((record) =>
        withTimeout(pb.collection('transactions').update(record.id, { deletedAt: '' }), REQUEST_TIMEOUT_MS)
      )
    );
  },
};