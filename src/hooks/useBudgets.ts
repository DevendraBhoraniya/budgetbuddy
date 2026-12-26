import { Budget, Currency, DEFAULT_ALERT_THRESHOLD } from '../types';
import { budgetService } from '../services/budget.service';
import { useCrud } from './useCrud';

const budgetCrudService = {
  getAll: (userId: string) => budgetService.getAll(userId),
  create: (userId: string, input: { month: string; totalLimit: number; currency: Currency }) =>
    budgetService.create(userId, input.month, input.totalLimit, input.currency),
  update: (id: string, updates: Partial<Budget>) => budgetService.update(id, updates),
  delete: (id: string) => budgetService.delete(id),
  restore: (id: string) => budgetService.restore(id),
};

export const useBudgets = (userId: string) => {
  const { items: budgets, ...crud } = useCrud(
    budgetCrudService,
    ['budgets', userId] as const,
    userId,
    'budget'
  );

  return {
    budgets,
    ...crud,
    add: (month: string, totalLimit: number, currency: Currency) =>
      crud.add({ month, totalLimit, currency }),
  };
};
