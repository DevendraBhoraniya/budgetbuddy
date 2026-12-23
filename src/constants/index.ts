import { PaymentMethod, Currency, TxnType } from '../types';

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

export const CATEGORIES: { name: string; type: TxnType; color: string }[] = [
  { name: 'Food', type: 'expense', color: '#ef4444' },
  { name: 'Transport', type: 'expense', color: '#f59e0b' },
  { name: 'Utilities', type: 'expense', color: '#8b5cf6' },
  { name: 'Entertainment', type: 'expense', color: '#ec4899' },
  { name: 'Salary', type: 'income', color: '#22c55e' },
  { name: 'Freelance', type: 'income', color: '#3b82f6' },
  { name: 'Investment', type: 'income', color: '#14b8a6' },
  { name: 'Other', type: 'expense', color: '#6b7280' },
];