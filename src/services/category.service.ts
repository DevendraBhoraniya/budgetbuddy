import type { RecordModel } from 'pocketbase';
import { Category } from '../types';
import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';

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
    const records = await pb.collection('categories').getFullList({
      filter: pb.filter('userId = {:userId}', { userId }),
      sort: 'name',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, name: string, type: 'income' | 'expense', color: string): Promise<Category> => {
    const data = { userId, name, type, color, isCustom: true };

    if (!isOnline()) {
      const tempId = `temp-${crypto.randomUUID()}`;
      await syncService.addToOutbox('create', 'categories', { ...data, id: tempId });
      return { ...data, id: tempId, createdAt: nowISO(), updatedAt: nowISO() } as unknown as Category;
    }

    const record = await pb.collection('categories').create(data);
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<Category>): Promise<Category> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('update', 'categories', { id, ...updates });
      return { ...updates, id, updatedAt: nowISO() } as unknown as Category;
    }

    const record = await pb.collection('categories').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    if (!isOnline() || id.startsWith('temp-')) {
      await syncService.addToOutbox('delete', 'categories', { id });
      return;
    }
    await pb.collection('categories').delete(id);
  },
};
