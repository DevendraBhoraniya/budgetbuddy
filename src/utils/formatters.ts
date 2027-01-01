import type { Currency, Transaction } from '@/types';

export const RATES_UNAVAILABLE = 'Rates unavailable';

const LOCALES: Record<string, string> = {
  USD: 'en-US',
  INR: 'en-IN',
  EUR: 'en-IE',
  GBP: 'en-GB',
};

export const formatCurrency = (amount: number, currency: Currency | string = 'INR'): string => {
  return new Intl.NumberFormat(LOCALES[currency] ?? 'en-IN', {
    style: 'currency',
    currency,
  }).format(amount);
};

export const formatCompactCurrency = (amount: number, currency: Currency | string = 'INR'): string =>
  new Intl.NumberFormat(LOCALES[currency] ?? 'en-IN', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);

export const formatConverted = (amount: number | null, currency: Currency | string = 'INR'): string =>
  amount === null ? RATES_UNAVAILABLE : formatCurrency(amount, currency);

export const percentChange = (value: number | null, previous: number | null): number | null =>
  value !== null && previous !== null && previous !== 0 ? ((value - previous) / Math.abs(previous)) * 100 : null;

type CurrencyTotals = { currency: string; income: number; expense: number };

const getPerCurrencyTotals = (transactions: Pick<Transaction, 'type' | 'amount' | 'currency'>[]): CurrencyTotals[] => {
  const byCurrency = new Map<string, CurrencyTotals>();
  for (const t of transactions) {
    const entry = byCurrency.get(t.currency) ?? { currency: t.currency, income: 0, expense: 0 };
    entry[t.type] += t.amount;
    byCurrency.set(t.currency, entry);
  }
  return [...byCurrency.values()];
};

export const formatPerCurrency = (
  transactions: Pick<Transaction, 'type' | 'amount' | 'currency'>[],
  pick: (totals: Pick<CurrencyTotals, 'income' | 'expense'>) => number,
  fallbackCurrency: string
): string => {
  const parts = getPerCurrencyTotals(transactions)
    .map((totals) => ({ currency: totals.currency, amount: pick(totals) }))
    .filter((part) => part.amount !== 0)
    .map((part) => formatCurrency(part.amount, part.currency));
  return parts.length ? parts.join(', ') : formatCurrency(0, fallbackCurrency);
};