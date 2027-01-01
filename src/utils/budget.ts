import type { Transaction } from '@/types';
import { sumConverted } from '@/lib/currency';

type Convert = (amount: number, from: string) => number | null;

export const budgetProgress = (spent: number | null, limit: number | null, alertThreshold = 0.8) => {
  const hasAmounts = spent !== null && limit !== null;
  const progress = hasAmounts && limit > 0 ? (spent / limit) * 100 : 0;
  const isOver = hasAmounts && spent > limit;
  const isNear = !isOver && progress > alertThreshold * 100;
  return { progress, isOver, isNear };
};

export const spentForBudget = (
  transactions: Transaction[],
  month: string,
  categoryId: string | undefined,
  convert: Convert
): number | null =>
  sumConverted(
    transactions
      .filter((t) => t.type === 'expense' && t.date.slice(0, 7) === month)
      .filter((t) => !categoryId || t.categoryId === categoryId)
      .map((t) => convert(t.amount, t.currency))
  );
