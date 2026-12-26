import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Currency, SavingsGoal } from '../types';
import { savingsGoalService } from '../services/savingsGoal.service';
import { useCrud } from './useCrud';

const savingsGoalCrudService = {
  getAll: (userId: string) => savingsGoalService.getAll(userId),
  create: (userId: string, input: { name: string; targetAmount: number; targetDate: string; currency: Currency }) =>
    savingsGoalService.create(userId, input.name, input.targetAmount, input.targetDate, input.currency),
  update: (id: string, updates: Partial<SavingsGoal>) => savingsGoalService.update(id, updates),
  delete: (id: string) => savingsGoalService.delete(id),
  restore: (id: string) => savingsGoalService.restore(id),
};

export const useSavingsGoals = (userId: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['savings_goals', userId] as const;
  const { items: goals, ...crud } = useCrud(savingsGoalCrudService, queryKey, userId, 'savings goal');

  const addAmountMutation = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      savingsGoalService.addAmount(id, amount),
    onMutate: async ({ id, amount }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<SavingsGoal[]>(queryKey);
      queryClient.setQueryData<SavingsGoal[]>(queryKey, (old = []) =>
        old.map((g) => (g.id === id ? { ...g, currentAmount: g.currentAmount + amount } : g))
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    goals,
    ...crud,
    add: (name: string, targetAmount: number, targetDate: string, currency: Currency) =>
      crud.add({ name, targetAmount, targetDate, currency }),
    addAmount: (id: string, amount: number) => addAmountMutation.mutateAsync({ id, amount }),
  };
};
