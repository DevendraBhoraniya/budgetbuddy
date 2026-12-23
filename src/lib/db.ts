import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { OutboxItem } from '@/types';

interface BudgetBuddyDB extends DBSchema {
  outbox: {
    key: string;
    value: OutboxItem;
    indexes: { 'by-createdAt': string };
  };
  idMap: {
    key: string;
    value: { tempId: string; realId: string };
  };
}

const DB_NAME = 'budgetbuddy';
const DB_VERSION = 3;

let dbPromise: Promise<IDBPDatabase<BudgetBuddyDB>> | null = null;

export const getDB = (): Promise<IDBPDatabase<BudgetBuddyDB>> => {
  if (!dbPromise) {
    dbPromise = openDB<BudgetBuddyDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          const outbox = db.createObjectStore('outbox', { keyPath: 'id' });
          outbox.createIndex('by-createdAt', 'createdAt');
        }
        if (oldVersion < 2) {
          db.createObjectStore('idMap', { keyPath: 'tempId' });
        }
        if (oldVersion < 3 && (db.objectStoreNames as DOMStringList).contains('syncLog')) {
          db.deleteObjectStore('syncLog' as never);
        }
      },
    });
  }
  return dbPromise;
};

let lastOutboxAt = 0;

export const outboxAdd = (item: Omit<OutboxItem, 'id' | 'createdAt'>): Promise<string> => {
  lastOutboxAt = Math.max(Date.now(), lastOutboxAt + 1);
  const createdAt = new Date(lastOutboxAt).toISOString();
  return getDB().then((db) => {
    const id = crypto.randomUUID();
    return db.put('outbox', { ...item, id, createdAt }).then(() => id);
  });
};

export const outboxGetAll = (): Promise<OutboxItem[]> => {
  return getDB().then((db) => db.getAllFromIndex('outbox', 'by-createdAt'));
};

export const outboxUpdate = (item: OutboxItem): Promise<void> => {
  return getDB().then((db) => db.put('outbox', item)).then(() => undefined);
};

export const outboxRemove = (id: string): Promise<void> => {
  return getDB().then((db) => db.delete('outbox', id));
};

export const idMapGet = (tempId: string): Promise<string | undefined> => {
  return getDB().then((db) => db.get('idMap', tempId)).then((entry) => entry?.realId);
};

export const idMapSet = (tempId: string, realId: string): Promise<void> => {
  return getDB().then((db) => db.put('idMap', { tempId, realId })).then(() => undefined);
};

export const clearOfflineData = async (): Promise<void> => {
  const db = await getDB();
  await Promise.all([db.clear('outbox'), db.clear('idMap')]);
};

export const isOnline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine;
