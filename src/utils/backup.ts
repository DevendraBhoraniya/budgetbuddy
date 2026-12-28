import { DEFAULT_ALERT_THRESHOLD } from '@/types';

export const COLLECTIONS = ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders'] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

// Only these fields are accepted from a backup file; ids and userId are always regenerated.
const FIELDS: Record<CollectionName, readonly string[]> = {
  categories: ['name', 'type', 'color', 'isCustom'],
  transactions: [
    'type', 'amount', 'categoryId', 'categoryName', 'currency', 'paymentMethod', 'note', 'date',
    'isRecurring', 'recurrencePattern', 'recurrenceEndDate',
    'deletedAt', 'parentTransactionId',
  ],
  budgets: ['month', 'totalLimit', 'currency', 'categoryId', 'alertThreshold', 'deletedAt'],
  savings_goals: ['name', 'targetAmount', 'currentAmount', 'currency', 'targetDate'],
  bill_reminders: ['name', 'amount', 'currency', 'isPaid', 'repeatMonthly', 'dueDate'],
};

// PocketBase record ids are 15 lowercase alphanumeric characters.
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

export type BackupRecord = Record<string, unknown>;
export type BackupData = {
  version: 1;
  exportedAt: string;
  collections: Record<CollectionName, BackupRecord[]>;
};
export type PlannedRecords = Record<CollectionName, BackupRecord[]>;
export type ImportPlan = { records: PlannedRecords; clearedCategoryCount: number };

export const sanitize = ({ created: _created, updated: _updated, collectionId: _collectionId, collectionName: _collectionName, expand: _expand, ...record }: BackupRecord) => record;

const isPlainObject = (value: unknown): value is BackupRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const newRecordId = (used: Set<string>): string => {
  let id: string;
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(15));
    id = Array.from(bytes, (byte) => ID_CHARS[byte % ID_CHARS.length]).join('');
  } while (used.has(id));
  used.add(id);
  return id;
};

export const parseBackup = (text: string): BackupData => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Invalid backup file: the file is not valid JSON.');
  }
  if (!isPlainObject(data) || data.version !== 1 || !isPlainObject(data.collections)) {
    throw new Error('Invalid backup file: unsupported backup format.');
  }
  for (const name of COLLECTIONS) {
    const records = data.collections[name];
    if (!Array.isArray(records) || records.some((record) => !isPlainObject(record))) {
      throw new Error(`Invalid backup file: invalid ${name} data.`);
    }
  }
  return data as unknown as BackupData;
};

export const planImport = (data: BackupData, userId: string, defaultCurrency: string): ImportPlan => {
  const usedIds = new Set<string>();
  const idMaps = {} as Record<CollectionName, Map<string, string>>;
  for (const name of COLLECTIONS) {
    idMaps[name] = new Map();
    for (const record of data.collections[name]) {
      if (typeof record.id !== 'string' || !record.id) continue;
      if (idMaps[name].has(record.id)) {
        throw new Error(`Invalid backup file: duplicate ${name} id "${record.id}".`);
      }
      idMaps[name].set(record.id, newRecordId(usedIds));
    }
  }

  const remap = (name: CollectionName, value: unknown): string =>
    typeof value === 'string' ? idMaps[name].get(value) ?? '' : '';

  const planned = {} as PlannedRecords;
  let clearedCategoryCount = 0;
  for (const name of COLLECTIONS) {
    planned[name] = data.collections[name].map((record) => {
      const oldId = typeof record.id === 'string' ? record.id : '';
      const next: BackupRecord = { id: idMaps[name].get(oldId) ?? newRecordId(usedIds), userId };
      for (const field of FIELDS[name]) {
        if (field in record) next[field] = record[field];
      }
      if (name === 'transactions') {
        const remappedId = typeof record.categoryId === 'string' ? idMaps.categories.get(record.categoryId) : undefined;
        if (remappedId) {
          next.categoryId = remappedId;
        } else {
          // Missing category: leave the transaction uncategorized rather than attributing it to another category.
          next.categoryId = '';
          next.categoryName = 'Uncategorized';
          if (typeof record.categoryId === 'string' && record.categoryId) clearedCategoryCount++;
        }
        if ('parentTransactionId' in record) {
          next.parentTransactionId = remap('transactions', record.parentTransactionId);
        }
        // Old backups can predate these required fields; mirror the app's create defaults.
        if (next.isRecurring === undefined) next.isRecurring = false;
        if (!next.recurrencePattern) next.recurrencePattern = 'none';
      } else if (name === 'budgets') {
        if ('categoryId' in record) {
          // budgets.categoryId is a relation, so an unknown category must be cleared instead of kept.
          next.categoryId = remap('categories', record.categoryId);
        }
        // Old backups predate the required threshold; the app creates budgets at 80%.
        if (next.alertThreshold == null) next.alertThreshold = DEFAULT_ALERT_THRESHOLD;
      } else if (name === 'savings_goals' && !next.currency) {
        // Older backups did not record goal currency.
        next.currency = defaultCurrency;
      }
      return next;
    });
  }
  return { records: planned, clearedCategoryCount };
};
