import type { Currency } from '@/types';

export const RATES_UNAVAILABLE = 'Rates unavailable';

export const formatCurrency = (amount: number, currency: Currency | string = 'USD'): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency as Currency,
  }).format(amount);
};

export const formatConverted = (amount: number | null, currency: Currency | string = 'USD'): string =>
  amount === null ? RATES_UNAVAILABLE : formatCurrency(amount, currency);

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
