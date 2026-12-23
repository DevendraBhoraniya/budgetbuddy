import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Currency, SavingsGoal } from '../types';
import { savingsGoalService } from '../services/savingsGoal.service';

export const useSavingsGoals = (userId: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['savings_goals', userId] as const;
  const query = useQuery<SavingsGoal[]>({
    queryKey,
    queryFn: () => savingsGoalService.getAll(userId),
    enabled: Boolean(userId),
  });
  const goals = query.data ?? [];

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  const createMutation = useMutation({
    mutationFn: (input: { name: string; targetAmount: number; targetDate: string; currency: Currency }) =>
      savingsGoalService.create(userId, input.name, input.targetAmount, input.targetDate, input.currency),
    onMutate: async ({ name, targetAmount, targetDate, currency }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<SavingsGoal[]>(queryKey);
      const optimistic: SavingsGoal = {
        id: `temp-${Date.now()}`,
        userId,
        name,
        targetAmount,
        currentAmount: 0,
        currency,
        targetDate,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<SavingsGoal[]>(queryKey, (old = []) => [...old, optimistic]);
      return { previous, optimistic };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (created, _input, context) => {
      if (context?.optimistic) {
        queryClient.setQueryData<SavingsGoal[]>(queryKey, (old = []) =>
          old.map((g) => (g.id === context.optimistic.id ? created : g))
        );
      }
    },
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<SavingsGoal> }) =>
      savingsGoalService.update(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<SavingsGoal[]>(queryKey);
      queryClient.setQueryData<SavingsGoal[]>(queryKey, (old = []) =>
        old.map((g) => (g.id === id ? { ...g, ...updates } : g))
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => savingsGoalService.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<SavingsGoal[]>(queryKey);
      queryClient.setQueryData<SavingsGoal[]>(queryKey, (old = []) => old.filter((g) => g.id !== id));
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: invalidate,
  });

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
    onSettled: invalidate,
  });

  const refresh = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const add = useCallback(
    (name: string, targetAmount: number, targetDate: string, currency: Currency) =>
      createMutation.mutateAsync({ name, targetAmount, targetDate, currency }),
    [createMutation]
  );

  const update = useCallback(
    (id: string, updates: Partial<SavingsGoal>) => updateMutation.mutateAsync({ id, updates }),
    [updateMutation]
  );

  const remove = useCallback((id: string) => deleteMutation.mutateAsync(id), [deleteMutation]);

  const addAmount = useCallback(
    (id: string, amount: number) => addAmountMutation.mutateAsync({ id, amount }),
    [addAmountMutation]
  );

  return {
    goals,
    loading:
      query.isLoading ||
      createMutation.isPending ||
      updateMutation.isPending ||
      deleteMutation.isPending ||
      addAmountMutation.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
    add,
    update,
    remove,
    addAmount,
  };
};