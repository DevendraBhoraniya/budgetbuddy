import { pb } from '@/lib/pocketbase';
import {
  outboxAdd,
  outboxGetAll,
  outboxRemove,
  outboxUpdate,
  idMapGet,
  idMapSet,
  isOnline,
} from '@/lib/db';
import { queryClient } from '@/lib/query';
import { withTimeout } from '@/lib/timeout';
import type { OutboxItem } from '@/types';
import { isPermanentSyncError } from '@/utils/sync';

const MAX_ATTEMPTS = 5;
const REQUEST_TIMEOUT_MS = 15000;

interface SyncResult {
  success: boolean;
  error?: string;
  permanent?: boolean;
}

interface SyncSummary {
  processed: number;
  failed: number;
  dropped: number;
}

const resolveId = async (id: string): Promise<string> => {
  if (!id.startsWith('temp-')) return id;
  const realId = await idMapGet(id);
  if (!realId) throw new Error('Waiting for the matching offline create to sync.');
  return realId;
};

const mapOutboxToPocketBase = async (item: OutboxItem): Promise<SyncResult> => {
  try {
    const collection = pb.collection(item.collection);
    const data = { ...(item.data as Record<string, unknown>) };
    switch (item.type) {
      case 'create': {
        const localId = typeof data.id === 'string' && data.id.startsWith('temp-') ? data.id : null;
        if (localId) delete data.id;

        // Idempotency: if a record with the same identifying fields already exists,
        // reuse it instead of creating a duplicate. This handles the case where a
        // create succeeded but the response was lost (network timeout, etc.).
        if (item.collection === 'transactions') {
          const existing = await withTimeout(
            pb.collection('transactions').getFullList({
              filter: pb.filter(
                'userId = {:userId} && date = {:date} && amount = {:amount} && categoryId = {:categoryId} && type = {:type}',
                {
                  userId: data.userId,
                  date: data.date,
                  amount: data.amount,
                  categoryId: data.categoryId,
                  type: data.type,
                }
              ),
              limit: 1,
            }),
            REQUEST_TIMEOUT_MS
          );
          if (existing.length > 0) {
            if (localId) await idMapSet(localId, existing[0].id);
            return { success: true };
          }
        }

        const created = await withTimeout(collection.create(data), REQUEST_TIMEOUT_MS);
        if (localId) await idMapSet(localId, created.id);
        break;
      }
      case 'update': {
        const id = await resolveId(String(data.id));
        const { id: _id, ...updates } = data;
        await collection.update(id, updates);
        break;
      }
      case 'delete': {
        const id = await resolveId(String(data.id));
        await collection.delete(id);
        break;
      }
      default:
        return { success: false, error: `Unknown operation type: ${item.type}`, permanent: true };
    }
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Sync failed',
      permanent: isPermanentSyncError(error),
    };
  }
};

const processOutboxInternal = async (): Promise<SyncSummary> => {
  if (!isOnline()) return { processed: 0, failed: 0, dropped: 0 };
  const items = await outboxGetAll();
  if (items.length === 0) return { processed: 0, failed: 0, dropped: 0 };

  let processed = 0;
  let failed = 0;
  let dropped = 0;
  let lastDropError = '';
  const syncedCollections = new Set<string>();

  for (const item of items) {
    const result = await mapOutboxToPocketBase(item);
    if (result.success) {
      await outboxRemove(item.id);
      processed++;
      syncedCollections.add(item.collection);
      continue;
    }

    failed++;
    const attempts = (item.attempts ?? 0) + 1;
    if (result.permanent || attempts >= MAX_ATTEMPTS) {
      await outboxRemove(item.id);
      dropped++;
      lastDropError = result.error ?? '';
    } else {
      await outboxUpdate({ ...item, attempts, lastError: result.error });
    }
  }

  for (const collection of syncedCollections) {
    void queryClient.invalidateQueries({ queryKey: [collection] });
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('budgetbuddy:outbox-change', {
      detail: dropped > 0 ? { dropped, error: lastDropError } : undefined,
    }));
  }
  return { processed, failed, dropped };
};

let inFlight: Promise<SyncSummary> | null = null;

export const syncService = {
  async processOutbox(): Promise<SyncSummary> {
    if (inFlight) return inFlight;
    inFlight = processOutboxInternal();
    try {
      return await inFlight;
    } finally {
      inFlight = null;
    }
  },

  async getPendingCount(): Promise<number> {
    const items = await outboxGetAll();
    return items.length;
  },

  async addToOutbox(type: 'create' | 'update' | 'delete', collection: string, data: Record<string, unknown>): Promise<string> {
    const id = await outboxAdd({ type, collection, data });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('budgetbuddy:outbox-add'));
      window.dispatchEvent(new Event('budgetbuddy:outbox-change'));
    }
    return id;
  },
};

export const registerSyncHandlers = () => {
  const syncIfOnline = async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      await syncService.processOutbox();
    }
  };
  const syncWhenVisible = () => {
    if (document.visibilityState === 'visible') void syncIfOnline();
  };

  window.addEventListener('online', syncIfOnline);
  window.addEventListener('budgetbuddy:outbox-add', syncIfOnline);
  document.addEventListener('visibilitychange', syncWhenVisible);
  void syncIfOnline();

  return () => {
    window.removeEventListener('online', syncIfOnline);
    window.removeEventListener('budgetbuddy:outbox-add', syncIfOnline);
    document.removeEventListener('visibilitychange', syncWhenVisible);
  };
};
