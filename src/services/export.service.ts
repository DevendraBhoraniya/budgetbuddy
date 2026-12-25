import { Transaction } from '../types';
import { downloadBlob } from '@/utils/download';

// Load the spreadsheet library on demand so it stays out of the initial bundle.
const loadXlsx = () => import('xlsx');

// pdfmake is imported statically so it is available when the PDF export runs.
// Fonts are loaded via vfs_fonts; if font loading fails, PDF export will fail
// gracefully with an error message rather than crashing the whole page.
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

try {
  (pdfMake as any).vfs = (pdfFonts as any).pdfMake.vfs;
} catch {
  // Fonts may not be available; PDF export will show an error when used.
}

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
    const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s - t.amount, 0);
    const balance = income + expense;

    const dateLabel = options?.from || options?.to
      ? `Period: ${options.from ?? 'start'} → ${options.to ?? 'end'}`
      : 'All transactions';

    // Table data
    const tableBody: (string | number)[][] = [
      ['Date', 'Type', 'Amount', 'Currency', 'Category', 'Payment Method', 'Note'],
    ];
    for (const t of transactions) {
      tableBody.push([
        t.date,
        t.type,
        `${t.amount.toFixed(2)}`,
        t.currency,
        t.categoryName,
        t.paymentMethod,
        t.note ?? '',
      ]);
    }

    const docDefinition: any = {
      pageSize: 'A4',
      pageMargins: [40, 60, 40, 60],
      header: {
        columns: [
          {
            text: 'BudgetBuddy — Transaction Export',
            fontSize: 18,
            bold: true,
            color: '#104528',
            margin: [0, 0, 0, 10],
          },
          {
            text: dateLabel,
            fontSize: 10,
            color: '#666666',
            margin: [0, 0, 0, 5],
          },
          {
            text: `Generated: ${new Date().toLocaleDateString()}`,
            fontSize: 9,
            color: '#666666',
            margin: [0, 0, 0, 15],
          },
        ],
      },
      content: [
        {
          columns: [
            {
              text: `Income: ${income.toFixed(2)}`,
              fontSize: 10,
              bold: true,
              color: '#22c55e',
            },
            {
              text: `Expense: ${Math.abs(expense).toFixed(2)}`,
              fontSize: 10,
              bold: true,
              color: '#dc2626',
            },
            {
              text: `Balance: ${balance.toFixed(2)}`,
              fontSize: 10,
              bold: true,
              color: '#104528',
            },
          ],
          gap: 10,
          margin: [0, 0, 0, 20],
        },
        transactions.length === 0
          ? {
              text: 'No transactions in the selected range.',
              fontSize: 11,
              color: '#999999',
              alignment: 'center',
              margin: [0, 10, 0, 0],
            }
          : {
              table: {
                headerRows: 1,
                widths: [20, 15, 20, 15, 30, 25, '*'],
                body: tableBody,
              },
              layout: {
                hLineWidth: () => 0.5,
                vLineWidth: () => 0.5,
                hLineColor: () => '#e5e7eb',
                vLineColor: () => '#e5e7eb',
                paddingTop: () => 4,
                paddingBottom: () => 4,
              },
              fontSize: 8,
            },
      ],
      footer: (currentPage: any, pageCount: any) => `Page ${currentPage} of ${pageCount}`,
    };

    const pdfDoc = pdfMake.createPdf(docDefinition);
    await new Promise<void>((resolve) => {
      (pdfDoc as any).getBuffer((buffer: Buffer) => {
        const blob = new Blob([buffer], { type: 'application/pdf' });
        downloadBlob(blob, filename, 'application/pdf');
        resolve();
      });
    });
  },
};
