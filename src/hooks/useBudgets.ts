import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Budget } from '../types';
import { budgetService } from '../services/budget.service';

export const useBudgets = (userId: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['budgets', userId] as const;
  const query = useQuery<Budget[]>({
    queryKey,
    queryFn: () => budgetService.getAll(userId),
    enabled: Boolean(userId),
  });
  const budgets = query.data ?? [];

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  const createMutation = useMutation({
    mutationFn: (input: { month: string; totalLimit: number; currency: string }) =>
      budgetService.create(userId, input.month, input.totalLimit, input.currency),
    onMutate: async ({ month, totalLimit, currency }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Budget[]>(queryKey);
      const optimistic: Budget = {
        id: `temp-${Date.now()}`,
        userId,
        month,
        totalLimit,
        currency: currency as any,
        alertThreshold: 0.8,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<Budget[]>(queryKey, (old = []) => [optimistic, ...old]);
      return { previous, optimistic };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (created, _input, context) => {
      if (context?.optimistic) {
        queryClient.setQueryData<Budget[]>(queryKey, (old = []) =>
          old.map((b) => (b.id === context.optimistic.id ? created : b))
        );
      }
    },
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Budget> }) =>
      budgetService.update(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Budget[]>(queryKey);
      queryClient.setQueryData<Budget[]>(queryKey, (old = []) =>
        old.map((b) => (b.id === id ? { ...b, ...updates } : b))
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => budgetService.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Budget[]>(queryKey);
      queryClient.setQueryData<Budget[]>(queryKey, (old = []) => old.filter((b) => b.id !== id));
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
    (month: string, totalLimit: number, currency: string) =>
      createMutation.mutateAsync({ month, totalLimit, currency }),
    [createMutation]
  );

  const update = useCallback(
    (id: string, updates: Partial<Budget>) => updateMutation.mutateAsync({ id, updates }),
    [updateMutation]
  );

  const remove = useCallback((id: string) => deleteMutation.mutateAsync(id), [deleteMutation]);
  const getForMonth = useCallback((month: string) => budgetService.getForMonth(userId, month), [userId]);

  return {
    budgets,
    loading: query.isLoading || createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
    add,
    update,
    remove,
    getForMonth,
  };
};