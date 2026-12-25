import type { Currency } from '@/types';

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

export const formatConverted = (amount: number | null, currency: Currency | string = 'INR'): string =>
  amount === null ? RATES_UNAVAILABLE : formatCurrency(amount, currency);

export const percentChange = (value: number | null, previous: number | null): number | null =>
  value !== null && previous !== null && previous !== 0 ? ((value - previous) / Math.abs(previous)) * 100 : null;
