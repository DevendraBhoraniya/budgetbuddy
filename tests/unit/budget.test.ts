import { describe, expect, it } from 'vitest';
import { spentForBudget } from '@/utils/budget';
import type { Transaction } from '@/types';

const txn = (overrides: Partial<Transaction>): Transaction => ({
  id: 't1',
  userId: 'u1',
  type: 'expense',
  amount: 10,
  currency: 'USD',
  categoryId: 'food',
  categoryName: 'Food',
  paymentMethod: 'cash',
  note: '',
  date: '2026-11-05',
  isRecurring: false,
  recurrencePattern: 'none',
  createdAt: '2026-11-05T00:00:00Z',
  updatedAt: '2026-11-05T00:00:00Z',
  ...overrides,
});

const convert = (amount: number, from: string) => (from === 'USD' ? amount * 2 : amount);

describe('spentForBudget', () => {
  const transactions = [
    txn({ id: '1', date: '2026-11-05', amount: 10, currency: 'USD' }),
    txn({ id: '2', date: '2026-11-20', amount: 30, currency: 'INR', categoryId: 'rent' }),
    txn({ id: '3', date: '2026-12-01', amount: 100, currency: 'INR' }),
    txn({ id: '4', date: '2026-11-10', amount: 50, currency: 'INR', type: 'income' }),
  ];

  it('uses the budget month instead of always the current month', () => {
    expect(spentForBudget(transactions, '2026-11', undefined, convert)).toBe(50);
    expect(spentForBudget(transactions, '2026-12', undefined, convert)).toBe(100);
    expect(spentForBudget(transactions, '2026-10', undefined, convert)).toBe(0);
  });

  it('filters by category when given', () => {
    expect(spentForBudget(transactions, '2026-11', 'rent', convert)).toBe(30);
    expect(spentForBudget(transactions, '2026-11', 'food', convert)).toBe(20);
  });

  it('returns null when a needed exchange rate is unavailable', () => {
    expect(spentForBudget(transactions, '2026-11', undefined, () => null)).toBeNull();
  });
});
