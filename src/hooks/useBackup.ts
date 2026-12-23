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
      await backupService.importAll(userId, file, defaultCurrency);
      await queryClient.invalidateQueries();
      setMessage('Backup imported successfully.');
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Import failed. Your existing data was not changed.');
    } finally {
      setImporting(false);
    }
  }, [queryClient, userId, defaultCurrency]);

  return { exportBackup, importBackup, exporting, importing, message, isError };
};
