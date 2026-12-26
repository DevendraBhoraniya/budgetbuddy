import type { RecordModel } from 'pocketbase';
import { Category } from '../types';
import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';
import { softDelete, restoreSoftDeleted } from './soft-delete';

const mapRecord = (record: RecordModel): Category => ({
  id: record.id,
  userId: record.userId,
  name: record.name,
  type: record.type,
  color: record.color,
  isCustom: record.isCustom,
  createdAt: record.created,
});

const nowISO = (): string => new Date().toISOString();

export const categoryService = {
  getAll: async (userId: string): Promise<Category[]> => {
    const records = await withTimeout(
      pb.collection('categories').getFullList({
        filter: pb.filter("userId = {:userId} && deletedAt = ''", { userId }),
        sort: 'name',
      }),
      REQUEST_TIMEOUT_MS
    );
    return records.map(mapRecord);
  },

  create: async (userId: string, name: string, type: 'income' | 'expense', color: string): Promise<Category> => {
    const data = { userId, name, type, color, isCustom: true };

    if (!isOnline()) {
      const tempId = `temp-${crypto.randomUUID()}`;
      await syncService.addToOutbox('create', 'categories', { ...data, id: tempId });
      return { ...data, id: tempId, createdAt: nowISO(), updatedAt: nowISO() } as unknown as Category;
    }

    const record = await withTimeout(pb.collection('categories').create(data), REQUEST_TIMEOUT_MS);
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<Category>): Promise<Category> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'categories', { id, ...updates });
      return { ...updates, id, updatedAt: nowISO() } as unknown as Category;
    }

    const record = await withTimeout(pb.collection('categories').update(id, updates), REQUEST_TIMEOUT_MS);
    return mapRecord(record);
  },

  delete: (id: string): Promise<void> => softDelete('categories', id),

  restore: (id: string): Promise<void> => restoreSoftDeleted('categories', id),
};
