export type UserRole = 'user' | 'admin';
export type TxnType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'upi' | 'bank' | 'card';
export type RecurrencePattern = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Currency = 'USD' | 'INR' | 'EUR' | 'GBP';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  currency: Currency;
  avatar?: string;
  acceptedTermsVersion?: string;
  acceptedTermsAt?: string;
  ageConfirmed?: boolean;
}

export interface SignupConsent {
  acceptedTerms: boolean;
  ageConfirmed: boolean;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: TxnType;
  color: string;
  isCustom: boolean;
  createdAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TxnType;
  amount: number;
  currency: Currency;
  categoryId: string;
  categoryName: string;
  paymentMethod: PaymentMethod;
  note: string;
  date: string;
  isRecurring: boolean;
  recurrencePattern: RecurrencePattern;
  recurrenceEndDate?: string;
  parentTransactionId?: string;
  clientId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface TransactionInput {
  type: TxnType;
  amount: number;
  currency: Currency;
  categoryId: string;
  categoryName?: string;
  paymentMethod: PaymentMethod;
  note?: string;
  date: string;
  isRecurring?: boolean;
  recurrencePattern?: RecurrencePattern;
  recurrenceEndDate?: string;
}

export interface Budget {
  id: string;
  userId: string;
  month: string;
  totalLimit: number;
  currency: Currency;
  categoryId?: string;
  alertThreshold: number;
  createdAt: string;
}

export const DEFAULT_ALERT_THRESHOLD = 0.8;

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  currency: Currency;
  targetDate: string;
  createdAt: string;
}

export interface BillReminder {
  id: string;
  userId: string;
  name: string;
  amount: number;
  currency: Currency;
  dueDate: string;
  isPaid: boolean;
  repeatMonthly: boolean;
  createdAt: string;
}

export interface OutboxItem {
  id: string;
  type: 'create' | 'update' | 'delete';
  collection: string;
  data: unknown;
  createdAt: string;
  attempts?: number;
  lastError?: string;
}
