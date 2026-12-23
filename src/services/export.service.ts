import { Transaction } from '../types';
import { downloadBlob } from '@/utils/download';

const toRows = (transactions: Transaction[]) =>
  transactions.map((t) => ({
    Date: t.date,
    Type: t.type,
    Amount: t.amount,
    Currency: t.currency,
    Category: t.categoryName,
    'Payment Method': t.paymentMethod,
    Note: t.note,
    'Created At': t.createdAt,
  }));

// Load the spreadsheet library on demand so it stays out of the initial bundle.
const loadXlsx = () => import('xlsx');

export const exportService = {
  exportTransactionsToCSV: async (transactions: Transaction[], filename: string = 'transactions.csv'): Promise<void> => {
    const XLSX = await loadXlsx();
    const csv = XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(toRows(transactions)));
    // UTF-8 BOM keeps non-ASCII characters readable when the file is opened in Excel.
    downloadBlob(`\uFEFF${csv}`, filename, 'text/csv;charset=utf-8');
  },

  exportTransactionsToExcel: async (transactions: Transaction[], filename: string = 'transactions.xlsx'): Promise<void> => {
    const XLSX = await loadXlsx();
    const worksheet = XLSX.utils.json_to_sheet(toRows(transactions));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Transactions');
    XLSX.writeFile(workbook, filename);
  },
};
