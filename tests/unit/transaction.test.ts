import { describe, expect, it } from 'vitest';
import { transactionService } from '@/services/transaction.service';

describe('transaction service amount validation', () => {
  const baseInput = {
    type: 'expense' as const,
    amount: 10,
    currency: 'INR' as const,
    categoryId: 'cat1',
    categoryName: 'Food',
    paymentMethod: 'cash' as const,
    note: '',
    date: '2026-12-24',
  };

  it('create() rejects amount <= 0', async () => {
    await expect(transactionService.create('user1', { ...baseInput, amount: 0 })).rejects.toThrow(
      'Amount must be greater than 0'
    );
    await expect(transactionService.create('user1', { ...baseInput, amount: -5 })).rejects.toThrow(
      'Amount must be greater than 0'
    );
  });

  it('create() rejects NaN and Infinity', async () => {
    await expect(transactionService.create('user1', { ...baseInput, amount: NaN })).rejects.toThrow(
      'Amount must be greater than 0'
    );
    await expect(transactionService.create('user1', { ...baseInput, amount: Infinity })).rejects.toThrow(
      'Amount must be greater than 0'
    );
  });

  it('update() rejects amount <= 0 when amount is present', async () => {
    await expect(transactionService.update('tx1', { amount: 0 })).rejects.toThrow(
      'Amount must be greater than 0'
    );
    await expect(transactionService.update('tx1', { amount: -1 })).rejects.toThrow(
      'Amount must be greater than 0'
    );
  });

  it('update() rejects NaN and Infinity when amount is present', async () => {
    await expect(transactionService.update('tx1', { amount: NaN })).rejects.toThrow(
      'Amount must be greater than 0'
    );
    await expect(transactionService.update('tx1', { amount: Infinity })).rejects.toThrow(
      'Amount must be greater than 0'
    );
  });
});
