import { ClientResponseError } from 'pocketbase';
import type { OutboxItem } from '@/types';

// 401/403 may resolve after re-authentication and 408/429 are transient.
const TRANSIENT_CLIENT_STATUSES = [401, 403, 408, 429];

// Other 4xx responses (validation failures, missing records, conflicts) will never
// succeed on retry, so the outbox drops them instead of retrying forever.
export const isPermanentSyncError = (error: unknown): boolean =>
  error instanceof ClientResponseError &&
  error.status >= 400 &&
  error.status < 500 &&
  !TRANSIENT_CLIENT_STATUSES.includes(error.status);

const COLLECTION_LABELS: Record<string, [singular: string, plural: string]> = {
  transactions: ['transaction', 'transactions'],
  budgets: ['budget', 'budgets'],
  categories: ['category', 'categories'],
  savings_goals: ['savings goal', 'savings goals'],
  bill_reminders: ['bill reminder', 'bill reminders'],
};

export interface PendingGroup {
  collection: string;
  label: string;
  count: number;
}

export const pendingGroups = (items: OutboxItem[]): PendingGroup[] => {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item.collection, (counts.get(item.collection) ?? 0) + 1);
  return [...counts].map(([collection, count]) => {
    const base = collection.replace(/_/g, ' ');
    const fallback: [string, string] = [
      base.endsWith('s') ? base.slice(0, -1) : base,
      base.endsWith('s') ? base : `${base}s`,
    ];
    const [singular, plural] = COLLECTION_LABELS[collection] ?? fallback;
    return { collection, label: count === 1 ? singular : plural, count };
  });
};

export const describePending = (items: OutboxItem[]): string =>
  pendingGroups(items).map(({ count, label }) => `${count} ${label}`).join(', ');

export const offlineEmptyMessage = (what: string): string =>
  `Device is offline — no saved ${what} on this device`;
