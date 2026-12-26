import { pb } from '@/lib/pocketbase';
import { syncService } from './sync.service';
import { downloadBlob } from '@/utils/download';
import { todayISO } from '@/utils/dateHelpers';
import { REQUEST_TIMEOUT_MS, withTimeout } from '@/lib/timeout';
import {
  COLLECTIONS,
  parseBackup,
  planImport,
  sanitize,
  type BackupData,
  type PlannedRecords,
} from '@/utils/backup';

export interface ImportResult {
  clearedCategoryCount: number;
}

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
    existing[name] = await withTimeout(
      pb.collection(name).getFullList({
        filter: pb.filter('userId = {:userId}', { userId }),
      }),
      REQUEST_TIMEOUT_MS
    );
  }
  return existing;
};

export const backupService = {
  async exportAll(userId: string, filename = `budgetbuddy-backup-${todayISO()}.json`): Promise<void> {
    const collections = {} as BackupData['collections'];
    for (const name of COLLECTIONS) {
      const records = await withTimeout(
        pb.collection(name).getFullList({
          filter: pb.filter("userId = {:userId} && deletedAt = ''", { userId }),
          sort: '-created',
        }),
        REQUEST_TIMEOUT_MS
      );
      collections[name] = records.map((record) => sanitize(record));
    }

    const data: BackupData = { version: 1, exportedAt: new Date().toISOString(), collections };
    downloadBlob(JSON.stringify(data, null, 2), filename, 'application/json');
  },

  async importAll(userId: string, file: File, defaultCurrency: string): Promise<ImportResult> {
    // Validate and plan the whole file before touching the database.
    const { records: planned, clearedCategoryCount } = planImport(parseBackup(await file.text()), userId, defaultCurrency);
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

    try {
      await withTimeout(
        pb.send('/api/budgetbuddy/import', { method: 'POST', body: { collections: planned } }),
        REQUEST_TIMEOUT_MS
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      throw new Error(
        `Import failed (${reason}). Your existing data was not changed. ` +
        `A pre-import backup was downloaded before this operation: ${preImportFilename}`
      );
    }
    return { clearedCategoryCount };
  },
};
