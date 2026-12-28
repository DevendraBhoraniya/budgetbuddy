import { describe, expect, it } from 'vitest';
import { parseBackup, planImport } from '@/utils/backup';

const backupJson = (collections: Record<string, unknown[]>) => JSON.stringify({
  version: 1,
  exportedAt: '2026-12-23T00:00:00.000Z',
  collections: {
    categories: [],
    transactions: [],
    budgets: [],
    savings_goals: [],
    bill_reminders: [],
    ...collections,
  },
});

const orphanTransaction = {
  id: 'txold', type: 'expense', amount: 10, categoryId: 'nonexistent', categoryName: 'Food',
  currency: 'USD', paymentMethod: 'cash', note: '', date: '2026-01-01', isRecurring: false,
  recurrencePattern: 'none', recurrenceEndDate: '', deletedAt: '', parentTransactionId: '',
  userId: 'attacker', created: 'x',
};

describe('backup parsing and import planning', () => {
  it('rejects invalid JSON, unsupported versions and malformed collections', () => {
    expect(() => parseBackup('not json')).toThrow('not valid JSON');
    expect(() => parseBackup(JSON.stringify({ version: 2, collections: {} }))).toThrow('unsupported backup format');
    expect(() => parseBackup(backupJson({ categories: ['bad'] }))).toThrow('invalid categories data');
  });

  it('regenerates ids and userId, whitelists fields and remaps relations', () => {
    const data = parseBackup(backupJson({
      categories: [{ id: 'catold', name: 'Food', type: 'expense', color: '#fff', isCustom: false, userId: 'attacker', created: 'x' }],
      transactions: [{
        id: 'txold', type: 'expense', amount: 10, categoryId: 'catold', categoryName: 'Food',
        currency: 'USD', paymentMethod: 'cash', note: '', date: '2026-01-01', isRecurring: false,
        recurrencePattern: 'none', recurrenceEndDate: '', deletedAt: '', parentTransactionId: 'txold',
        userId: 'attacker', created: 'x',
      }],
      budgets: [{ id: 'budgetold', month: '2026-01', totalLimit: 100, currency: 'USD', categoryId: 'catold', categoryLimit: 0, alertThreshold: 0.8, userId: 'attacker' }],
      savings_goals: [{ id: 'goalold', name: 'Trip', targetAmount: 1000, currentAmount: 10, targetDate: '2026-12-31' }],
      bill_reminders: [{ id: 'billold', name: 'Rent', amount: 500, currency: 'USD', dueDate: '2026-01-01', isPaid: false, repeatMonthly: true }],
    }));

    const { records: planned, clearedCategoryCount } = planImport(data, 'user-1', 'EUR');
    const [category] = planned.categories;
    const [transaction] = planned.transactions;
    const [budget] = planned.budgets;
    const [goal] = planned.savings_goals;
    const [bill] = planned.bill_reminders;

    for (const record of [...planned.categories, ...planned.transactions, ...planned.budgets, ...planned.savings_goals, ...planned.bill_reminders]) {
      expect(record.userId).toBe('user-1');
      expect(record.id).toMatch(/^[a-z0-9]{15}$/);
      expect(record.id).not.toBe('catold');
    }
    expect(category).not.toHaveProperty('created');
    expect(transaction.categoryId).toBe(category.id);
    expect(transaction.parentTransactionId).toBe(transaction.id);
    expect(budget.categoryId).toBe(category.id);
    expect(goal.currency).toBe('EUR');
    expect(bill.repeatMonthly).toBe(true);
    expect(clearedCategoryCount).toBe(0);
  });

  it('keeps explicit goal currency and clears unknown budget category relations', () => {
    const data = parseBackup(backupJson({
      budgets: [{ id: 'b1', month: '2026-01', totalLimit: 100, currency: 'USD', categoryId: 'missing' }],
      transactions: [{ id: 't1', type: 'expense', amount: 5, categoryId: 'missing', currency: 'USD', date: '2026-01-01' }],
      savings_goals: [{ id: 'g1', name: 'Trip', targetAmount: 100, currentAmount: 0, currency: 'GBP', targetDate: '2026-12-31' }],
    }));

    const { records: planned, clearedCategoryCount } = planImport(data, 'user-1', 'EUR');
    expect(planned.budgets[0].categoryId).toBe('');
    expect(planned.transactions[0].categoryId).toBe('');
    expect(planned.transactions[0].categoryName).toBe('Uncategorized');
    expect(clearedCategoryCount).toBe(1);
    expect(planned.savings_goals[0].currency).toBe('GBP');
  });

  it('fills required fields missing from old backups with the app defaults', () => {
    const data = parseBackup(backupJson({
      transactions: [{ id: 't1', type: 'expense', amount: 5, categoryId: 'missing', currency: 'USD', date: '2026-01-01' }],
      budgets: [
        { id: 'b1', month: '2026-01', totalLimit: 100, currency: 'USD', categoryId: 'missing' },
        { id: 'b2', month: '2026-02', totalLimit: 200, currency: 'USD', alertThreshold: 0.5, deletedAt: '2026-02-01 10:00:00.000Z' },
      ],
    }));

    const { records: planned } = planImport(data, 'user-1', 'EUR');
    const [transaction] = planned.transactions;
    expect(transaction.isRecurring).toBe(false);
    expect(transaction.recurrencePattern).toBe('none');
    const [budget, softDeletedBudget] = planned.budgets;
    expect(budget.alertThreshold).toBe(0.8);
    expect(softDeletedBudget.alertThreshold).toBe(0.5);
    expect(softDeletedBudget.deletedAt).toBe('2026-02-01 10:00:00.000Z');
  });

  it('rejects duplicate record ids within a collection', () => {
    const data = parseBackup(backupJson({
      categories: [
        { id: 'same', name: 'Food', type: 'expense', color: '#fff', isCustom: false },
        { id: 'same', name: 'Rent', type: 'expense', color: '#000', isCustom: false },
      ],
    }));
    expect(() => planImport(data, 'user-1', 'USD')).toThrow('duplicate categories id');
  });

  it('clears orphaned transaction categories instead of assigning the first backup category, and counts them', () => {
    const data = parseBackup(backupJson({
      categories: [{ id: 'catfood', name: 'Food', type: 'expense', color: '#fff', isCustom: false }],
      transactions: [
        orphanTransaction,
        { ...orphanTransaction, id: 'tx2', categoryId: 'catfood', categoryName: 'Food' },
      ],
    }));

    const { records: planned, clearedCategoryCount } = planImport(data, 'user-1', 'EUR');
    const [category] = planned.categories;
    const [orphan, mapped] = planned.transactions;
    expect(orphan.categoryId).toBe('');
    expect(orphan.categoryName).toBe('Uncategorized');
    expect(orphan.categoryId).not.toBe(category.id);
    expect(mapped.categoryId).toBe(category.id);
    expect(clearedCategoryCount).toBe(1);
  });
});
