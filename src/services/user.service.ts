import type { RecordModel } from 'pocketbase';
import { User } from '../types';
import { pb } from '@/lib/pocketbase';
import { mapUser } from '@/utils/user';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';

const USERS_PER_PAGE = 20;

export const userService = {
  getList: async (page: number, perPage: number): Promise<{ items: User[]; totalItems: number; totalPages: number }> => {
    const records = await withTimeout(pb.collection('users').getList(page, perPage, { sort: '-created' }), REQUEST_TIMEOUT_MS);
    return {
      items: records.items.map((record) => mapUser(record)),
      totalItems: records.totalItems,
      totalPages: records.totalPages,
    };
  },

  countByFilter: async (filter?: string): Promise<number> =>
    (await withTimeout(pb.collection('users').getList(1, 1, filter ? { filter } : {}), REQUEST_TIMEOUT_MS)).totalItems,

  requestPasswordReset: async (email: string): Promise<void> => {
    await withTimeout(pb.collection('users').requestPasswordReset(email), REQUEST_TIMEOUT_MS);
  },
};
