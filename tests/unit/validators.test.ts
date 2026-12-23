import { describe, expect, it } from 'vitest';
import { transactionSchema } from '@/utils/validators';

const valid = {
  type: 'expense',
  amount: '12.5',
  currency: 'INR',
  categoryId: 'cat1',
  paymentMethod: 'cash',
  date: '2026-12-23',
};

describe('transactionSchema', () => {
  it('accepts a valid transaction', () => {
    expect(transactionSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects zero or non-numeric amounts', () => {
    expect(transactionSchema.safeParse({ ...valid, amount: '0' }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...valid, amount: 'abc' }).success).toBe(false);
  });

  it('rejects unsupported currencies and missing categories', () => {
    expect(transactionSchema.safeParse({ ...valid, currency: 'JPY' }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...valid, categoryId: '' }).success).toBe(false);
  });
});
