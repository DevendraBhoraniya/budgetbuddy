import { Transaction } from '../types';
import { downloadBlob } from '@/utils/download';

// Load the spreadsheet library on demand so it stays out of the initial bundle.
const loadXlsx = () => import('xlsx');

// Static import so jspdf-autotable's side-effect registers autoTable on jsPDF.
import AutoTable from 'jspdf-autotable';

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

  exportTransactionsToPDF: async (
    transactions: Transaction[],
    filename: string = 'transactions.pdf',
    options?: { from?: string; to?: string; currency?: string }
  ): Promise<void> => {
    const jsPDFModule = await import('jspdf');
    const jsPDF = (jsPDFModule as any).default || (jsPDFModule as any).jsPDF;

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // Title block
    doc.setFontSize(20);
    doc.setTextColor(16, 69, 40); // teal dark
    doc.text('BudgetBuddy — Transaction Export', 14, 22);

    doc.setFontSize(11);
    doc.setTextColor(100, 100, 100);
    const dateLabel = options?.from || options?.to
      ? `Period: ${options.from ?? 'start'} → ${options.to ?? 'end'}`
      : 'All transactions';
    doc.text(dateLabel, 14, 32);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 40);

    // Summary stats
    const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s - t.amount, 0);
    const balance = income + expense;

    doc.setFontSize(9);
    doc.setTextColor(34, 139, 34); // green
    doc.text(`Income: ${income.toFixed(2)}`, 14, 50);
    doc.setTextColor(220, 38, 38); // red
    doc.text(`Expense: ${Math.abs(expense).toFixed(2)}`, 50, 50);
    doc.setTextColor(16, 69, 40);
    doc.text(`Balance: ${balance.toFixed(2)}`, 90, 50);

    if (transactions.length === 0) {
      doc.setFontSize(10);
      doc.setTextColor(150, 150, 150);
      doc.text('No transactions in the selected range.', 14, 62);
      doc.save(filename);
      return;
    }

    // Table
    const columns = ['Date', 'Type', 'Amount', 'Currency', 'Category', 'Payment Method', 'Note'];
    const rows = transactions.map((t) => [
      t.date,
      t.type,
      `${t.amount.toFixed(2)}`,
      t.currency,
      t.categoryName,
      t.paymentMethod,
      t.note ?? '',
    ]);

    (doc as any).autoTable({
      startY: 60,
      head: [columns],
      body: rows,
      headStyles: { fillColor: [16, 69, 40], textColor: [255, 255, 255], fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [240, 248, 245] },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 15 },
        2: { cellWidth: 20 },
        3: { cellWidth: 15 },
        4: { cellWidth: 30 },
        5: { cellWidth: 25 },
        6: { cellWidth: 40 },
      },
      didDrawPage: () => {
        const pageCount = (doc as any).internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Page ${doc.internal.getCurrentPageInfo().pageNumber} of ${pageCount}`, 14, doc.internal.pageSize.height - 8);
      },
    });

    doc.save(filename);
  },
};
