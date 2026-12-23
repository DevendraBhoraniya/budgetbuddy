import { Transaction, TransactionInput, TxnType, Currency } from '../types';
import { currencyLib } from '../lib/currency';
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
  recurrenceEndDate: record.recurrenceEndDate,
  parentTransactionId: record.parentTransactionId,
  exchangeRate: record.exchangeRate,
  convertedAmount: record.convertedAmount,
  createdAt: record.created,
  updatedAt: record.updated,
  deletedAt: record.deletedAt,
});

const buildTransactionData = (
  userId: string,
  input: TransactionInput,
  categoryName: string,
  exchangeRate?: number,
  convertedAmount?: number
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
  exchangeRate,
  convertedAmount,
});

export const transactionService = {
  getAll: async (userId: string): Promise<Transaction[]> => {
    const records = await pb.collection('transactions').getFullList({
      filter: `userId = '${userId}' && deletedAt = ''`,
      sort: '-created',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, input: TransactionInput, userCurrency: Currency): Promise<Transaction> => {
    let exchangeRate: number | undefined;
    let convertedAmount: number | undefined;

    if (input.currency !== userCurrency) {
      convertedAmount = await currencyLib.convert(input.amount, input.currency, userCurrency);
      exchangeRate = convertedAmount / input.amount;
    }

    const categoryName = await resolveCategoryName(userId, input.categoryId, input.type, input.categoryName);
    const data = buildTransactionData(userId, input, categoryName, exchangeRate, convertedAmount);

    if (!isOnline()) {
      const tempId = `temp-${crypto.randomUUID()}`;
      await syncService.addToOutbox('create', 'transactions', { ...data, id: tempId });
      return { ...data, id: tempId, createdAt: nowISO(), updatedAt: nowISO(), deletedAt: '' };
    }

    const record = await pb.collection('transactions').create(data);
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<TransactionInput>, userCurrency: Currency): Promise<Transaction> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'transactions', { id, ...updates });
      return { ...updates, id, updatedAt: nowISO() } as unknown as Transaction;
    }

    const existing = await pb.collection('transactions').getOne(id);

    let exchangeRate = existing.exchangeRate;
    let convertedAmount = existing.convertedAmount;
    const newAmount = updates.amount ?? existing.amount;
    const newCurrency = updates.currency ?? existing.currency;

    if (newCurrency !== userCurrency && existing.currency !== userCurrency) {
      convertedAmount = await currencyLib.convert(newAmount, newCurrency, userCurrency);
      exchangeRate = convertedAmount / newAmount;
    } else if (newCurrency !== userCurrency) {
      convertedAmount = await currencyLib.convert(newAmount, newCurrency, userCurrency);
      exchangeRate = convertedAmount / newAmount;
    } else if (existing.currency !== userCurrency && newCurrency === userCurrency) {
      convertedAmount = newAmount;
      exchangeRate = 1;
    } else {
      exchangeRate = undefined;
      convertedAmount = undefined;
    }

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
      exchangeRate,
      convertedAmount,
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