import type { Currency, User } from '@/types';

// The PocketBase user record as it reaches the app: only `id` is guaranteed.
export type UserRecord = {
  id: string;
  email?: string;
  name?: string;
  role?: string;
  currency?: string;
  isActive?: boolean;
  avatar?: string;
};

// Single source of truth for turning a PocketBase user record into the app's User shape.
export const mapUser = (record: UserRecord): User => ({
  id: record.id,
  email: record.email || '',
  fullName: record.name || '',
  role: (record.role || 'user') as User['role'],
  isActive: record.isActive !== false,
  currency: (record.currency || 'INR') as Currency,
  avatar: record.avatar,
});
