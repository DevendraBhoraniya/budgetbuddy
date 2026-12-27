import { pb } from '@/lib/pocketbase';
import { ClientResponseError } from 'pocketbase';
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
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';
import type { OutboxItem } from '@/types';
import { isPermanentSyncError } from '@/utils/sync';

const MAX_ATTEMPTS = 5;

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

const isDuplicateClientIdError = (error: unknown): boolean => {
  if (!(error instanceof ClientResponseError) || error.status !== 400) return false;
  const data = error.response?.data as Record<string, { code?: string } | undefined> | undefined;
  return data?.clientId?.code === 'validation_not_unique';
};

const findTransactionIdByClientId = async (userId: string, clientId: string): Promise<string | null> => {
  try {
    const existing = await withTimeout(
      pb.collection('transactions').getFirstListItem(
        pb.filter('userId = {:userId} && clientId = {:clientId}', { userId, clientId })
      ),
      REQUEST_TIMEOUT_MS
    );
    return existing.id;
  } catch (error) {
    if (error instanceof ClientResponseError && error.status === 404) return null;
    throw error;
  }
};

const mapOutboxToPocketBase = async (item: OutboxItem): Promise<SyncResult> => {
  try {
    const collection = pb.collection(item.collection);
    const data = { ...(item.data as Record<string, unknown>) };
    switch (item.type) {
      case 'create': {
        const localId = typeof data.id === 'string' && data.id.startsWith('temp-') ? data.id : null;
        if (localId) delete data.id;

        const trackClientId = item.collection === 'transactions';
        if (trackClientId && (typeof data.clientId !== 'string' || !data.clientId)) {
          // Items queued before clientId existed still sync as normal creates; persist so replays reuse it.
          data.clientId = crypto.randomUUID();
          await outboxUpdate({ ...item, data: { ...(item.data as Record<string, unknown>), clientId: data.clientId } });
        }

        try {
          const created = await withTimeout(collection.create(data), REQUEST_TIMEOUT_MS);
          if (localId) await idMapSet(localId, created.id);
        } catch (error) {
          if (!trackClientId || !isDuplicateClientIdError(error)) throw error;
          // Same clientId already stored: an earlier attempt succeeded but its response was lost.
          const existingId = await findTransactionIdByClientId(String(data.userId), String(data.clientId));
          if (!existingId) throw error;
          if (localId) await idMapSet(localId, existingId);
        }
        break;
      }
      case 'update': {
        const id = await resolveId(String(data.id));
        const { id: _id, ...updates } = data;
        await withTimeout(collection.update(id, updates), REQUEST_TIMEOUT_MS);
        break;
      }
      case 'delete': {
        const id = await resolveId(String(data.id));
        await withTimeout(collection.delete(id), REQUEST_TIMEOUT_MS);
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

const dispatchWindowEvent = (name: string, detail?: unknown) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(detail === undefined ? new Event(name) : new CustomEvent(name, { detail }));
};

const processOutboxInternal = async (): Promise<SyncSummary> => {
  if (!isOnline()) return { processed: 0, failed: 0, dropped: 0 };
  const items = await outboxGetAll();
  if (items.length === 0) return { processed: 0, failed: 0, dropped: 0 };

  dispatchWindowEvent('budgetbuddy:sync-start');
  try {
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
    dispatchWindowEvent('budgetbuddy:outbox-change', dropped > 0 ? { dropped, error: lastDropError } : undefined);
    return { processed, failed, dropped };
  } finally {
    dispatchWindowEvent('budgetbuddy:sync-end');
  }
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

  async getPendingItems(): Promise<OutboxItem[]> {
    return outboxGetAll();
  },

  async getPendingCount(): Promise<number> {
    return (await outboxGetAll()).length;
  },

  async addToOutbox(type: 'create' | 'update' | 'delete', collection: string, data: Record<string, unknown>): Promise<string> {
    const payload = type === 'create' && collection === 'transactions'
      ? { ...data, clientId: crypto.randomUUID() }
      : data;
    const id = await outboxAdd({ type, collection, data: payload });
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
