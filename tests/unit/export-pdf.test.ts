import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Transaction } from '@/types';
import { formatCurrency } from '@/utils/formatters';

const mocks = vi.hoisted(() => ({
  fetchRates: vi.fn(),
  doc: null as Record<string, any> | null,
  filename: '',
}));

vi.mock('pdfmake/build/pdfmake', () => ({
  default: {
    createPdf: (doc: Record<string, unknown>) => {
      mocks.doc = doc as Record<string, any>;
      return {
        download: (filename: string) => {
          mocks.filename = filename;
        },
      };
    },
    addVirtualFileSystem: vi.fn(),
  },
}));

vi.mock('pdfmake/build/vfs_fonts', () => ({
  default: {},
}));

vi.mock('@/lib/currency', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/currency')>();
  return {
    ...actual,
    currencyLib: { ...actual.currencyLib, fetchRates: mocks.fetchRates },
  };
});

import { exportService } from '@/services/export.service';

const transaction = (overrides: Partial<Transaction>): Transaction => ({
  id: 'tx1',
  userId: 'u1',
  type: 'expense',
  amount: 100,
  currency: 'INR',
  categoryId: 'c1',
  categoryName: 'Food',
  paymentMethod: 'cash',
  note: '',
  date: '2026-12-24',
  isRecurring: false,
  recurrencePattern: 'none',
  createdAt: '2026-12-24T00:00:00.000Z',
  updatedAt: '2026-12-24T00:00:00.000Z',
  ...overrides,
});

const pdfParts = () => {
  const doc = mocks.doc!;
  const summary = doc.content[2].columns;
  const table = doc.content[3].table.body as string[][];
  return {
    income: summary[0].columns[1].text as string,
    expense: summary[1].columns[1].text as string,
    balance: summary[2].columns[1].text as string,
    table,
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.doc = null;
  mocks.filename = '';
});

describe('exportTransactionsToPDF currency conversion', () => {
  it('converts rows and totals into the selected currency', async () => {
    mocks.fetchRates.mockResolvedValueOnce({ EUR: 1, USD: 1, INR: 80 });
    const transactions = [
      transaction({ id: 'tx1', type: 'income', amount: 10, currency: 'USD' }),
      transaction({ id: 'tx2', type: 'expense', amount: 200, currency: 'INR' }),
    ];

    await exportService.exportTransactionsToPDF(transactions, 'out.pdf', { currency: 'INR' });

    const { income, expense, balance, table } = pdfParts();
    expect(mocks.fetchRates).toHaveBeenCalledTimes(1);
    expect(mocks.filename).toBe('out.pdf');
    expect(income).toBe(formatCurrency(800, 'INR'));
    expect(expense).toBe(formatCurrency(200, 'INR'));
    expect(balance).toBe(formatCurrency(600, 'INR'));
    // Mixed currencies keep the original currency column.
    expect(table[1][2]).toBe(formatCurrency(800, 'INR'));
    expect(table[1][3]).toBe('USD');
    expect(table[2][2]).toBe(formatCurrency(200, 'INR'));
    expect(table[3][2]).toBe(formatCurrency(600, 'INR'));
  });

  it('falls back to per-currency totals when rates are unavailable', async () => {
    mocks.fetchRates.mockRejectedValueOnce(new Error('rates offline'));
    const transactions = [
      transaction({ id: 'tx1', type: 'income', amount: 10, currency: 'USD' }),
      transaction({ id: 'tx2', type: 'expense', amount: 50, currency: 'INR' }),
      transaction({ id: 'tx3', type: 'expense', amount: 5, currency: 'USD' }),
    ];

    await exportService.exportTransactionsToPDF(transactions, 'out.pdf', { currency: 'INR' });

    const { income, expense, balance, table } = pdfParts();
    expect(income).toBe(formatCurrency(10, 'USD'));
    expect(expense).toBe(`${formatCurrency(5, 'USD')}, ${formatCurrency(50, 'INR')}`);
    expect(balance).toBe(`${formatCurrency(5, 'USD')}, ${formatCurrency(-50, 'INR')}`);
    // Rows keep original amounts and currencies instead of showing unavailable.
    expect(table[1][2]).toBe(formatCurrency(10, 'USD'));
    expect(table[1][3]).toBe('USD');
    expect(table[2][2]).toBe(formatCurrency(50, 'INR'));
    expect(table[2][3]).toBe('INR');
    expect(table[3][2]).toBe(formatCurrency(5, 'USD'));
    expect(table[4][2]).toBe(`${formatCurrency(5, 'USD')}, ${formatCurrency(-50, 'INR')}`);
  });

  it('does not fetch rates when every transaction is already in the selected currency', async () => {
    const transactions = [
      transaction({ id: 'tx1', type: 'income', amount: 100, currency: 'USD' }),
      transaction({ id: 'tx2', type: 'expense', amount: 40, currency: 'USD' }),
    ];

    await exportService.exportTransactionsToPDF(transactions, 'out.pdf', { currency: 'USD' });

    const { income, expense, balance, table } = pdfParts();
    expect(mocks.fetchRates).not.toHaveBeenCalled();
    expect(income).toBe(formatCurrency(100, 'USD'));
    expect(expense).toBe(formatCurrency(40, 'USD'));
    expect(balance).toBe(formatCurrency(60, 'USD'));
    expect(table[1][2]).toBe(formatCurrency(100, 'USD'));
    expect(table[3][2]).toBe(formatCurrency(60, 'USD'));
  });
});
