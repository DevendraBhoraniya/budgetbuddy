import { useCallback } from 'react';
import { Transaction } from '../types';
import { exportService } from '../services/export.service';

export const useExport = () => {
  const exportToCSV = useCallback((transactions: Transaction[], filename?: string) => {
    exportService.exportTransactionsToCSV(transactions, filename);
  }, []);

  const exportToExcel = useCallback((transactions: Transaction[], filename?: string) => {
    exportService.exportTransactionsToExcel(transactions, filename);
  }, []);

  return { exportToCSV, exportToExcel };
};
