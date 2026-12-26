import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';

type SoftDeleteCollection = 'categories' | 'budgets' | 'bill_reminders' | 'savings_goals';

const setDeletedAt = async (collection: SoftDeleteCollection, id: string, deletedAt: string): Promise<void> => {
  const update = { id, deletedAt };
  if (!isOnline() || id.startsWith('temp-')) {
    await syncService.addToOutbox('update', collection, update);
    return;
  }
  await withTimeout(pb.collection(collection).update(id, update), REQUEST_TIMEOUT_MS);
};

export const softDelete = (collection: SoftDeleteCollection, id: string): Promise<void> =>
  setDeletedAt(collection, id, new Date().toISOString());

export const restoreSoftDeleted = (collection: SoftDeleteCollection, id: string): Promise<void> =>
  setDeletedAt(collection, id, '');
