import type { RecordModel } from 'pocketbase';
import { Category } from '../types';
import { pb } from '@/lib/pocketbase';

const mapRecord = (record: RecordModel): Category => ({
  id: record.id,
  userId: record.userId,
  name: record.name,
  type: record.type,
  color: record.color,
  isCustom: record.isCustom,
  createdAt: record.created,
});

export const categoryService = {
  getAll: async (userId: string): Promise<Category[]> => {
    const records = await pb.collection('categories').getFullList({
      filter: pb.filter('userId = {:userId}', { userId }),
      sort: 'name',
    });
    return records.map(mapRecord);
  },

  create: async (userId: string, name: string, type: 'income' | 'expense', color: string): Promise<Category> => {
    const record = await pb.collection('categories').create({
      userId,
      name,
      type,
      color,
      isCustom: true,
    });
    return mapRecord(record);
  },

  update: async (id: string, updates: Partial<Category>): Promise<Category> => {
    const record = await pb.collection('categories').update(id, updates);
    return mapRecord(record);
  },

  delete: async (id: string): Promise<void> => {
    await pb.collection('categories').delete(id);
  },
};