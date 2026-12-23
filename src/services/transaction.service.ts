import type { RecordModel } from 'pocketbase';
import { Transaction, TransactionInput, TxnType } from '../types';
import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';

const nowISO = (): string => new Date().toISOString();

const resolveCategoryName = async (
  userId: string,
  categoryId: string,
  type: TxnType,
  fallbackName?: string
): Promise<string> => {
  if (!isOnline()) return fallbackName ?? '';
  const category = await pb.collection('categories').getOne(categoryId);
  if (category.userId !== userId || category.type !== type) {
    throw new Error('Selected category does not match this transaction type. Please choose another category.');
  }
  return category.name;
};

const mapRecord = (record: RecordModel): Transaction => ({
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
  recurrenceEndDate: record.recurrenceEndDate,
  parentTransactionId: record.parentTransactionId,
  createdAt: record.created,
  updatedAt: record.updated,
  deletedAt: record.deletedAt,
});

const buildTransactionData = (
  userId: string,
  input: TransactionInput,
  categoryName: string
) => ({
  userId,
  type: input.type,
  amount: input.amount,
  currency: input.currency,
  categoryId: input.categoryId,
  categoryName,
  paymentMethod: input.paymentMethod,
  note: input.note ?? '',
  date: input.date,
  isRecurring: input.isRecurring ?? false,
  recurrencePattern: input.recurrencePattern ?? 'none',
  recurrenceEndDate: input.recurrenceEndDate,
});

export interface TransactionQuery {
  from?: string;
  before?: string;
  limit?: number;
  search?: string;
  type?: TxnType | 'all';
  page?: number;
  perPage?: number;
  enabled?: boolean;
}

export interface TransactionPage {
  items: Transaction[];
  totalItems: number;
  totalPages: number;
}

const buildListOptions = (userId: string, query: TransactionQuery) => {
  const clauses = ["userId = {:userId}", "deletedAt = ''"];
  const params: Record<string, string> = { userId };
  if (query.from) {
    clauses.push('date >= {:from}');
    params.from = query.from;
  }
  if (query.before) {
    clauses.push('date < {:before}');
    params.before = query.before;
  }
  if (query.type && query.type !== 'all') {
    clauses.push('type = {:type}');
    params.type = query.type;
  }
  if (query.search) {
    clauses.push('(categoryName ~ {:search} || note ~ {:search})');
    params.search = query.search;
  }
  return { filter: pb.filter(clauses.join(' && '), params), sort: '-created' };
};

export const transactionService = {
  getAll: async (userId: string, query: TransactionQuery = {}): Promise<Transaction[]> => {
    const options = buildListOptions(userId, query);
    const records = query.limit
      ? (await pb.collection('transactions').getList(1, query.limit, options)).items
      : await pb.collection('transactions').getFullList(options);
    return records.map(mapRecord);
  },

  getPage: async (userId: string, query: TransactionQuery = {}): Promise<TransactionPage> => {
    const result = await pb
      .collection('transactions')
      .getList(query.page ?? 1, query.perPage ?? 20, buildListOptions(userId, query));
    return {
      items: result.items.map(mapRecord),
      totalItems: result.totalItems,
      totalPages: result.totalPages,
    };
  },

  create: async (userId: string, input: TransactionInput): Promise<Transaction> => {
    const categoryName = await resolveCategoryName(userId, input.categoryId, input.type, input.categoryName);
    const data = buildTransactionData(userId, input, categoryName);

    if (!isOnline()) {
      const tempId = `temp-${crypto.randomUUID()}`;
      await syncService.addToOutbox('create', 'transactions', { ...data, id: tempId });
      return { ...data, id: tempId, createdAt: nowISO(), updatedAt: nowISO(), deletedAt: '' };
    }

    const record = await pb.collection('transactions').create(data);
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<TransactionInput>): Promise<Transaction> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'transactions', { id, ...updates });
      return { ...updates, id, updatedAt: nowISO() } as unknown as Transaction;
    }

    const existing = await pb.collection('transactions').getOne(id);

    const newAmount = updates.amount ?? existing.amount;
    const newCurrency = updates.currency ?? existing.currency;

    const effectiveType = updates.type ?? existing.type;
    const effectiveCategoryId = updates.categoryId ?? existing.categoryId;
    const categoryName =
      updates.categoryId || updates.type
        ? await resolveCategoryName(
            existing.userId,
            effectiveCategoryId,
            effectiveType,
            updates.categoryName ?? existing.categoryName
          )
        : existing.categoryName;

    const updateData = {
      ...updates,
      categoryId: effectiveCategoryId,
      categoryName,
      amount: newAmount,
      currency: newCurrency,
    };

    const record = await pb.collection('transactions').update(id, updateData);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    const updateData = { deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'transactions', { id, ...updateData });
      return;
    }
    await pb.collection('transactions').update(id, updateData);
  },

  undoDelete: async (id: string): Promise<void> => {
    const updateData = { deletedAt: '', updatedAt: new Date().toISOString() };
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'transactions', { id, ...updateData });
      return;
    }
    await pb.collection('transactions').update(id, updateData);
  },
};