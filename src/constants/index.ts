import { PaymentMethod, Currency } from '../types';

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank', label: 'Bank' },
  { value: 'card', label: 'Card' },
];

export const CURRENCIES: { value: Currency; label: string; symbol: string }[] = [
  { value: 'USD', label: 'US Dollar', symbol: '$' },
  { value: 'INR', label: 'Indian Rupee', symbol: '₹' },
  { value: 'EUR', label: 'Euro', symbol: '€' },
  { value: 'GBP', label: 'British Pound', symbol: '£' },
];

// Workbox runtime cache names (shared with the app so logout can clear them).
export const API_CACHE_NAME = 'pocketbase-api';
export const CURRENCY_CACHE_NAME = 'currency-rates';

// Matches the PocketBase purge grace period so Undo stays valid for the full window.
export const DELETE_UNDO_WINDOW_MS = 60_000;
