import { Transaction } from '../types';
import { downloadBlob } from '@/utils/download';
import { formatCurrency, formatPerCurrency } from '@/utils/formatters';
import { convertAmount, currencyLib, sumConverted } from '@/lib/currency';

// Load the spreadsheet library on demand so it stays out of the initial bundle.
const loadXlsx = () => import('xlsx');

// pdfmake is imported statically so it is available when the PDF export runs.
// Fonts are loaded via vfs_fonts; if font loading fails, PDF export will fail
// gracefully with an error message rather than crashing the whole page.
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

try {
  pdfMake.addVirtualFileSystem(pdfFonts);
} catch {
  // Fonts may not be available; PDF export will show an error when used.
}

type DocumentDefinition = Parameters<typeof pdfMake.createPdf>[0];

/**
 * Format a date string (YYYY-MM-DD) as "24 Dec 2026".
 */
export const formatDateDisplay = (date: string): string => {
  const d = new Date(`${date}T00:00:00`);
  const day = d.getDate().toString().padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
};

/**
 * Sanitise text so characters that the font can't render are replaced with "?".
 * pdfmake's default font (Roboto via vfs_fonts) supports Latin-1 and some
 * extended Latin, but not emoji or many non-Latin scripts. Unsupported
 * glyphs render as boxes (tofu).
 */
export const sanitizeText = (text: string): string => {
  let result = '';
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (
      (code! >= 0x20 && code! <= 0x7e) ||
      (code! >= 0xa0 && code! <= 0x24f) ||
      (code! >= 0x1e00 && code! <= 0x1eff)
    ) {
      result += ch;
    } else {
      result += '?';
    }
  }
  return result;
};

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
    XLSX.writeFile(workbook, filename, { bookType: 'xlsx' });
  },

  exportTransactionsToPDF: async (
    transactions: Transaction[],
    filename: string = 'transactions.pdf',
    options?: { from?: string; to?: string; currency?: string }
  ): Promise<void> => {
    const targetCurrency = options?.currency || 'INR';
    const needsRates = transactions.some((t) => t.currency !== targetCurrency);
    const rates = needsRates ? await currencyLib.fetchRates().catch(() => null) : {};
    const converted = transactions.map((t) => ({
      ...t,
      convertedAmount: convertAmount(t.amount, t.currency, targetCurrency, rates),
    }));
    const sumOf = (type: Transaction['type']) =>
      sumConverted(converted.filter((t) => t.type === type).map((t) => t.convertedAmount));
    const income = sumOf('income');
    const expense = sumOf('expense');
    const balance = income === null || expense === null ? null : income - expense;
    const incomeText = income !== null
      ? formatCurrency(income, targetCurrency)
      : formatPerCurrency(transactions, (t) => t.income, targetCurrency);
    const expenseText = expense !== null
      ? formatCurrency(Math.abs(expense), targetCurrency)
      : formatPerCurrency(transactions, (t) => t.expense, targetCurrency);
    const balanceText = balance !== null
      ? formatCurrency(balance, targetCurrency)
      : formatPerCurrency(transactions, (t) => t.income - t.expense, targetCurrency);

    const dateLabel = options?.from || options?.to
      ? `${options.from} to ${options.to}`
      : 'All transactions';

    // Determine if we need to show the currency column (mixed currencies)
    const currencies = new Set(transactions.map((t) => t.currency));
    const showCurrency = currencies.size > 1;

    // Build table rows
    const tableBody: (string | number)[][] = [
      ['Date', 'Type', 'Amount', ...(showCurrency ? ['Currency'] : []), 'Category', 'Payment Method', 'Note'],
    ];
    for (const t of converted) {
      const amountText = t.convertedAmount === null
        ? formatCurrency(t.amount, t.currency)
        : formatCurrency(t.convertedAmount, targetCurrency);
      const row: (string | number)[] = [
        formatDateDisplay(t.date),
        t.type.charAt(0).toUpperCase() + t.type.slice(1),
        amountText,
      ];
      if (showCurrency) row.push(t.currency);
      row.push(sanitizeText(t.categoryName), sanitizeText(t.paymentMethod), sanitizeText(t.note ?? ''));
      tableBody.push(row);
    }

    // Add totals row
    tableBody.push([
      'Total',
      '',
      balanceText,
      ...(showCurrency ? [''] : []),
      '',
      '',
      '',
    ]);

    const docDefinition: DocumentDefinition = {
      pageSize: 'A4',
      pageMargins: [40, 60, 40, 60],
      header: {
        columns: [
          {
            text: 'BudgetBuddy - Transaction Export',
            fontSize: 18,
            bold: true,
            color: '#064c39',
            margin: [0, 0, 0, 4],
          },
        ],
      },
      content: [
        // Period line
        {
          text: dateLabel,
          fontSize: 10,
          color: '#3d6653',
          margin: [0, 0, 0, 8],
        },
        // Generated + transaction count line
        {
          text: `Generated: ${new Date().toLocaleDateString()}   |   Transactions: ${transactions.length}`,
          fontSize: 9,
          color: '#3d6653',
          margin: [0, 0, 0, 16],
        },
        // Summary cards
        {
          columns: [
            {
              columns: [
                { text: 'Income', fontSize: 9, color: '#3d6653', margin: [0, 0, 2, 4] },
                { text: incomeText, fontSize: 14, bold: true, color: '#10602d' },
              ],
              width: '33%',
            },
            {
              columns: [
                { text: 'Expense', fontSize: 9, color: '#3d6653', margin: [0, 0, 2, 4] },
                { text: expenseText, fontSize: 14, bold: true, color: '#ce2222' },
              ],
              width: '33%',
            },
            {
              columns: [
                { text: 'Net Balance', fontSize: 9, color: '#3d6653', margin: [0, 0, 2, 4] },
                {
                  text: balanceText,
                  fontSize: 14,
                  bold: true,
                  color: balance === null ? '#3d6653' : balance >= 0 ? '#064c39' : '#ce2222',
                },
              ],
              width: '34%',
            },
          ],
          columnGap: 10,
          margin: [0, 0, 0, 20],
        },
        transactions.length === 0
          ? {
              text: 'No transactions for this period.',
              fontSize: 11,
              color: '#3d6653',
              alignment: 'center',
              margin: [0, 10, 0, 0],
            }
          : {
              table: {
                headerRows: 1,
                widths: ['14%', '10%', '15%', ...(showCurrency ? ['8%'] : []), '17%', '14%', '*'],
                body: tableBody,
              },
              layout: {
                hLineWidth: () => 0.5,
                vLineWidth: () => 0.5,
                hLineColor: () => '#cae2d7',
                vLineColor: () => '#cae2d7',
                paddingTop: () => 4,
                paddingBottom: () => 4,
              },
              fontSize: 8,
            },
      ],
      footer: (currentPage: number, pageCount: number) => [
        {
          text: 'BudgetBuddy',
          fontSize: 8,
          color: '#3d6653',
          alignment: 'left',
          margin: [40, 0, 0, 0],
        },
        {
          text: `Page ${currentPage} of ${pageCount}`,
          fontSize: 8,
          color: '#3d6653',
          alignment: 'right',
          margin: [0, 0, 40, 0],
        },
      ],
    };

    const pdfDoc = pdfMake.createPdf(docDefinition);
    pdfDoc.download(filename);
  },
};
