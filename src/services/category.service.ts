import { Category } from '../types';
import { pb } from '@/lib/pocketbase';

export const categoryService = {
  getAll: async (userId: string): Promise<Category[]> => {
    const records = await pb.collection('categories').getFullList({
      filter: `userId = '${userId}'`,
      sort: 'name',
    });
    return records.map((r) => ({
      id: r.id,
      userId: r.userId,
      name: r.name,
      type: r.type,
      color: r.color,
      isCustom: r.isCustom,
      createdAt: r.created,
    })) as Category[];
  },

  create: async (userId: string, name: string, type: 'income' | 'expense', color: string): Promise<Category> => {
    const record = await pb.collection('categories').create({
      userId,
      name,
      type,
      color,
      isCustom: true,
    });
    return {
      id: record.id,
      userId: record.userId,
      name: record.name,
      type: record.type,
      color: record.color,
      isCustom: record.isCustom,
      createdAt: record.created,
    } as Category;
  },

  update: async (id: string, updates: Partial<Category>): Promise<Category> => {
    const record = await pb.collection('categories').update(id, updates);
    return {
      id: record.id,
      userId: record.userId,
      name: record.name,
      type: record.type,
      color: record.color,
      isCustom: record.isCustom,
      createdAt: record.created,
    } as Category;
  },

  delete: async (id: string): Promise<void> => {
    await pb.collection('categories').delete(id);
  },
};