import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { isOnline } from '@/lib/db';

type SoftDeleteCollection = 'categories' | 'budgets' | 'bill_reminders' | 'savings_goals';

const setDeletedAt = async (collection: SoftDeleteCollection, id: string, deletedAt: string): Promise<void> => {
  const update = { id, deletedAt };
  if (!isOnline() || id.startsWith('temp-')) {
    await syncService.addToOutbox('update', collection, update);
    return;
  }
  await pb.collection(collection).update(id, update);
};

export const softDelete = (collection: SoftDeleteCollection, id: string): Promise<void> =>
  setDeletedAt(collection, id, new Date().toISOString());

export const restoreSoftDeleted = (collection: SoftDeleteCollection, id: string): Promise<void> =>
  setDeletedAt(collection, id, '');
