import type { Currency, User } from '@/types';
import { pb } from '@/lib/pocketbase';

// The PocketBase user record as it reaches the app: only `id` is guaranteed.
export type UserRecord = {
  id: string;
  email?: string;
  name?: string;
  role?: string;
  currency?: string;
  isActive?: boolean;
  avatar?: string;
  acceptedTermsVersion?: string;
  acceptedTermsAt?: string;
  ageConfirmed?: boolean;
};

export const avatarUrl = (user: Pick<User, 'id' | 'avatar'>): string | null =>
  user.avatar ? `${pb.baseUrl}/api/files/users/${user.id}/${user.avatar}` : null;

// Single source of truth for turning a PocketBase user record into the app's User shape.
export const mapUser = (record: UserRecord): User => ({
  id: record.id,
  email: record.email || '',
  fullName: record.name || '',
  role: (record.role || 'user') as User['role'],
  isActive: record.isActive !== false,
  currency: (record.currency || 'INR') as Currency,
  avatar: record.avatar,
  acceptedTermsVersion: record.acceptedTermsVersion || '',
  acceptedTermsAt: record.acceptedTermsAt || undefined,
  ageConfirmed: record.ageConfirmed === true,
});
