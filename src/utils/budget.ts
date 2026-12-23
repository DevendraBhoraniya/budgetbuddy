import type { Transaction } from '@/types';
import { sumConverted } from '@/lib/currency';

type Convert = (amount: number, from: string) => number | null;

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
