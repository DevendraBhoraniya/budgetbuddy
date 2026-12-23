import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { downloadBlob } from '@/utils/download';
import { todayISO } from '@/utils/dateHelpers';
import {
  COLLECTIONS,
  parseBackup,
  planImport,
  sanitize,
  type BackupData,
  type CollectionName,
  type PlannedRecords,
} from '@/utils/backup';

type CreatedRecord = { collection: CollectionName; id: string };

const ensureNoPendingChanges = async (): Promise<void> => {
  if ((await syncService.getPendingCount()) === 0) return;
  await syncService.processOutbox();
  if ((await syncService.getPendingCount()) > 0) {
    throw new Error('You have unsynced offline changes. Wait for them to sync before importing a backup.');
  }
};

const listOwnRecords = async (userId: string): Promise<PlannedRecords> => {
  const existing = {} as PlannedRecords;
  for (const name of COLLECTIONS) {
    existing[name] = await pb.collection(name).getFullList({
      filter: pb.filter('userId = {:userId}', { userId }),
    });
  }
  return existing;
};

export const backupService = {
  async exportAll(userId: string, filename = `budgetbuddy-backup-${todayISO()}.json`): Promise<void> {
    const collections = {} as BackupData['collections'];
    for (const name of COLLECTIONS) {
      const records = await pb.collection(name).getFullList({
        filter: pb.filter('userId = {:userId}', { userId }),
        sort: '-created',
      });
      collections[name] = records.map((record) => sanitize(record));
    }

    const data: BackupData = { version: 1, exportedAt: new Date().toISOString(), collections };
    downloadBlob(JSON.stringify(data, null, 2), filename, 'application/json');
  },

  async importAll(userId: string, file: File, defaultCurrency: string): Promise<void> {
    const planned = planImport(parseBackup(await file.text()), userId, defaultCurrency);
    await ensureNoPendingChanges();
    const existing = await listOwnRecords(userId);

    // Create the new records first; if anything fails, remove them so existing data stays untouched.
    const created: CreatedRecord[] = [];
    for (const name of COLLECTIONS) {
      for (const record of planned[name]) {
        try {
          await pb.collection(name).create(record);
        } catch (error) {
          const cleanup = await Promise.allSettled(created.map((item) => pb.collection(item.collection).delete(item.id)));
          const leftover = cleanup.some((result) => result.status === 'rejected');
          const reason = error instanceof Error ? error.message : 'unknown error';
          throw new Error(
            `Import failed while restoring ${name} (${reason}). Your existing data was not changed.`
            + (leftover ? ' Some newly created records could not be removed; import the same file again to clean them up.' : '')
          );
        }
        created.push({ collection: name, id: record.id as string });
      }
    }

    // Only delete the previous records once every new record exists.
    try {
      for (const name of [...COLLECTIONS].reverse()) {
        for (const record of existing[name]) {
          await pb.collection(name).delete(record.id as string);
        }
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      throw new Error(`The backup was restored, but some previous records could not be removed (${reason}). Import the same file again to finish cleanup.`);
    }
  },
};
