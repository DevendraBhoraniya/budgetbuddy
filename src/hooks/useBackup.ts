import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { backupService } from '@/services/backup.service';

export const useBackup = (userId: string, defaultCurrency: string) => {
  const queryClient = useQueryClient();
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const exportBackup = useCallback(async () => {
    setExporting(true);
    setMessage('');
    setIsError(false);
    try {
      await backupService.exportAll(userId);
      setMessage('Backup exported successfully.');
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  }, [userId]);

  const importBackup = useCallback(async (file: File) => {
    setImporting(true);
    setMessage('');
    setIsError(false);
    try {
      const result = await backupService.importAll(userId, file, defaultCurrency);
      await queryClient.invalidateQueries();
      const uncategorized = result.clearedCategoryCount > 0
        ? ` ${result.clearedCategoryCount} transaction${result.clearedCategoryCount === 1 ? '' : 's'} referenced a missing category and ${result.clearedCategoryCount === 1 ? 'was' : 'were'} left uncategorized.`
        : '';
      setMessage(`Backup imported successfully.${uncategorized}`);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Import failed. Your existing data was not changed.');
    } finally {
      setImporting(false);
    }
  }, [queryClient, userId, defaultCurrency]);

  return { exportBackup, importBackup, exporting, importing, message, isError };
};
