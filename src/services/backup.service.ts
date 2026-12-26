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
  type BackupRecord,
  type CollectionName,
  type PlannedRecords,
} from '@/utils/backup';

type CreatedRecord = { collection: CollectionName; id: string };
type DeletedRecord = { collection: CollectionName; id: string };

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

// Strip PocketBase system fields so a record can be re-created after a failed import.
const stripSystemFields = (record: BackupRecord): BackupRecord => {
  const { id: _id, created: _created, updated: _updated, collectionId: _collectionId, collectionName: _collectionName, expand: _expand, ...rest } = record;
  return rest;
};

async function rollbackImport(
  created: CreatedRecord[],
  deletedOld: DeletedRecord[],
  existing: PlannedRecords
): Promise<void> {
  // Delete newly created records.
  await Promise.allSettled(
    created.reverse().map((item) => pb.collection(item.collection).delete(item.id))
  );
  // Re-create old records that were deleted. PocketBase generates IDs server-side,
  // so old records get new IDs and cross-record relations are lost, but data is preserved.
  for (const name of COLLECTIONS) {
    for (const record of existing[name]) {
      await pb.collection(name).create(stripSystemFields(record));
    }
  }
}

export const backupService = {
  async exportAll(userId: string, filename = `budgetbuddy-backup-${todayISO()}.json`): Promise<void> {
    const collections = {} as BackupData['collections'];
    for (const name of COLLECTIONS) {
      const records = await pb.collection(name).getFullList({
        filter: pb.filter("userId = {:userId} && deletedAt = ''", { userId }),
        sort: '-created',
      });
      collections[name] = records.map((record) => sanitize(record));
    }

    const data: BackupData = { version: 1, exportedAt: new Date().toISOString(), collections };
    downloadBlob(JSON.stringify(data, null, 2), filename, 'application/json');
  },

  async importAll(userId: string, file: File, defaultCurrency: string): Promise<void> {
    // Validate and plan the whole file before touching the database.
    const planned = planImport(parseBackup(await file.text()), userId, defaultCurrency);
    await ensureNoPendingChanges();

    // Snapshot existing data before any writes.
    const existing = await listOwnRecords(userId);

    // Download a pre-import backup as a safety net.
    const preImportFilename = `budgetbuddy-pre-import-${todayISO()}.json`;
    const snapshot: BackupData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      collections: existing,
    };
    downloadBlob(JSON.stringify(snapshot, null, 2), preImportFilename, 'application/json');

    // Create the new records.
    const created: CreatedRecord[] = [];
    try {
      for (const name of COLLECTIONS) {
        for (const record of planned[name]) {
          const createdRecord = await pb.collection(name).create(record);
          created.push({ collection: name, id: createdRecord.id as string });
        }
      }
    } catch (error) {
      // Roll back: delete any records already created.
      await Promise.allSettled(
        created.reverse().map((item) => pb.collection(item.collection).delete(item.id))
      );
      const reason = error instanceof Error ? error.message : 'unknown error';
      throw new Error(`Import failed while creating records (${reason}). Your existing data was not changed.`);
    }

    // Delete the previous records once every new record exists.
    const deletedOld: DeletedRecord[] = [];
    try {
      for (const name of [...COLLECTIONS].reverse()) {
        for (const record of existing[name]) {
          await pb.collection(name).delete(record.id as string);
          deletedOld.push({ collection: name, id: record.id as string });
        }
      }
    } catch (error) {
      // Roll back fully: delete new records, re-create old records.
      await rollbackImport(created, deletedOld, existing);
      const reason = error instanceof Error ? error.message : 'unknown error';
      throw new Error(
        `Import failed during cleanup (${reason}). Newly created records were removed. ` +
        `Old records were re-created with new IDs (relations between them are lost). ` +
        `A pre-import backup was downloaded before this operation: ${preImportFilename}`
      );
    }
  },
};
