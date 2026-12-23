import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { downloadBlob } from '@/utils/download';
import { todayISO } from '@/utils/dateHelpers';

const COLLECTIONS = ['categories', 'transactions', 'budgets', 'savings_goals', 'bill_reminders'] as const;
type CollectionName = (typeof COLLECTIONS)[number];

// Only these fields are accepted from a backup file; ids and userId are always regenerated.
const FIELDS: Record<CollectionName, readonly string[]> = {
  categories: ['name', 'type', 'color', 'isCustom'],
  transactions: [
    'type', 'amount', 'categoryId', 'categoryName', 'currency', 'paymentMethod', 'note', 'date',
    'isRecurring', 'recurrencePattern', 'recurrenceEndDate',
    'deletedAt', 'parentTransactionId',
  ],
  budgets: ['month', 'totalLimit', 'currency', 'categoryId', 'categoryLimit', 'alertThreshold'],
  savings_goals: ['name', 'targetAmount', 'currentAmount', 'currency', 'targetDate'],
  bill_reminders: ['name', 'amount', 'currency', 'isPaid', 'repeatMonthly', 'dueDate'],
};

// PocketBase record ids are 15 lowercase alphanumeric characters.
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

type BackupRecord = Record<string, unknown>;
type BackupData = {
  version: 1;
  exportedAt: string;
  collections: Record<CollectionName, BackupRecord[]>;
};
type PlannedRecords = Record<CollectionName, BackupRecord[]>;
type CreatedRecord = { collection: CollectionName; id: string };

const sanitize = ({ created: _created, updated: _updated, collectionId: _collectionId, collectionName: _collectionName, expand: _expand, ...record }: BackupRecord) => record;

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

const parseBackup = (text: string): BackupData => {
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

const planImport = (data: BackupData, userId: string, defaultCurrency: string): PlannedRecords => {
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
  for (const name of COLLECTIONS) {
    planned[name] = data.collections[name].map((record) => {
      const oldId = typeof record.id === 'string' ? record.id : '';
      const next: BackupRecord = { id: idMaps[name].get(oldId) ?? newRecordId(usedIds), userId };
      for (const field of FIELDS[name]) {
        if (field in record) next[field] = record[field];
      }
      if (name === 'transactions') {
        // transactions.categoryId is plain text (cannot be blank), so an orphaned id is kept as-is.
        if (typeof record.categoryId === 'string') {
          next.categoryId = idMaps.categories.get(record.categoryId) ?? record.categoryId;
        }
        if ('parentTransactionId' in record) {
          next.parentTransactionId = remap('transactions', record.parentTransactionId);
        }
      } else if (name === 'budgets' && 'categoryId' in record) {
        // budgets.categoryId is a relation, so an unknown category must be cleared instead of kept.
        next.categoryId = remap('categories', record.categoryId);
      } else if (name === 'savings_goals' && !next.currency) {
        // Older backups did not record goal currency.
        next.currency = defaultCurrency;
      }
      return next;
    });
  }
  return planned;
};

const ensureNoPendingChanges = async (): Promise<void> => {
  if ((await syncService.getPendingCount()) === 0) return;
  await syncService.processOutbox();
  if ((await syncService.getPendingCount()) > 0) {
    throw new Error('You have unsynced offline changes. Wait for them to sync before importing a backup.');
  }
};

const listOwnRecords = async (userId: string): Promise<PlannedRecords> => {
  const existing = {} as PlannedRecords;
  for (const name of COLLECTIONS) {
    existing[name] = await pb.collection(name).getFullList({
      filter: pb.filter('userId = {:userId}', { userId }),
    });
  }
  return existing;
};

export const backupService = {
  async exportAll(userId: string, filename = `budgetbuddy-backup-${todayISO()}.json`): Promise<void> {
    const collections = {} as BackupData['collections'];
    for (const name of COLLECTIONS) {
      const records = await pb.collection(name).getFullList({
        filter: pb.filter('userId = {:userId}', { userId }),
        sort: '-created',
      });
      collections[name] = records.map((record) => sanitize(record));
    }

    const data: BackupData = { version: 1, exportedAt: new Date().toISOString(), collections };
    downloadBlob(JSON.stringify(data, null, 2), filename, 'application/json');
  },

  async importAll(userId: string, file: File, defaultCurrency: string): Promise<void> {
    const planned = planImport(parseBackup(await file.text()), userId, defaultCurrency);
    await ensureNoPendingChanges();
    const existing = await listOwnRecords(userId);

    // Create the new records first; if anything fails, remove them so existing data stays untouched.
    const created: CreatedRecord[] = [];
    for (const name of COLLECTIONS) {
      for (const record of planned[name]) {
        try {
          await pb.collection(name).create(record);
        } catch (error) {
          const cleanup = await Promise.allSettled(created.map((item) => pb.collection(item.collection).delete(item.id)));
          const leftover = cleanup.some((result) => result.status === 'rejected');
          const reason = error instanceof Error ? error.message : 'unknown error';
          throw new Error(
            `Import failed while restoring ${name} (${reason}). Your existing data was not changed.`
            + (leftover ? ' Some newly created records could not be removed; import the same file again to clean them up.' : '')
          );
        }
        created.push({ collection: name, id: record.id as string });
      }
    }

    // Only delete the previous records once every new record exists.
    try {
      for (const name of [...COLLECTIONS].reverse()) {
        for (const record of existing[name]) {
          await pb.collection(name).delete(record.id as string);
        }
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      throw new Error(`The backup was restored, but some previous records could not be removed (${reason}). Import the same file again to finish cleanup.`);
    }
  },
};
