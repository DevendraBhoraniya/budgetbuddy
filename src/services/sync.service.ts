import { pb } from '@/lib/pocketbase';
import {
  outboxAdd,
  outboxGetAll,
  outboxRemove,
  outboxUpdate,
  idMapGet,
  idMapSet,
  syncLogAdd,
  syncLogPrune,
  isOnline,
} from '@/lib/db';
import { queryClient } from '@/lib/query';
import type { OutboxItem } from '@/types';
import { Toast } from '@/components/overlays/toast-provider';

const MAX_ATTEMPTS = 5;
const SYNC_LOG_LIMIT = 100;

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
        const created = await collection.create(data);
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
      permanent: false,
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

  for (const item of items) {
    const result = await mapOutboxToPocketBase(item);
    if (result.success) {
      await outboxRemove(item.id);
      await syncLogAdd({ status: 'synced' });
      processed++;
      continue;
    }

    failed++;
    const attempts = (item.attempts ?? 0) + 1;
    if (result.permanent || attempts >= MAX_ATTEMPTS) {
      await outboxRemove(item.id);
      await syncLogAdd({ status: 'error', error: `Dropped after ${attempts} attempt(s): ${result.error}` });
      dropped++;
      lastDropError = result.error ?? '';
    } else {
      await outboxUpdate({ ...item, attempts, lastError: result.error });
      await syncLogAdd({ status: 'error', error: result.error });
    }
  }

  await syncLogPrune(SYNC_LOG_LIMIT);
  if (dropped > 0) {
    Toast.error(`${dropped} offline change${dropped === 1 ? '' : 's'} could not be synced and ${dropped === 1 ? 'was' : 'were'} discarded.`, { description: lastDropError });
  }
  if (processed > 0) void queryClient.invalidateQueries();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('budgetbuddy:outbox-change'));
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
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('budgetbuddy:outbox-change'));
    return id;
  },
};

export const registerSyncHandlers = () => {
  const syncIfOnline = async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      await syncService.processOutbox();
    }
  };

  window.addEventListener('online', syncIfOnline);
  // Periodic sync every 30 seconds when online
  const interval = setInterval(syncIfOnline, 30_000);

  // Initial sync
  syncIfOnline();

  return () => {
    window.removeEventListener('online', syncIfOnline);
    clearInterval(interval);
  };
};
