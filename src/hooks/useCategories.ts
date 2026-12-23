import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Category } from '../types';
import { categoryService } from '../services/category.service';

export const useCategories = (userId: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['categories', userId] as const;

  const query = useQuery<Category[]>({
    queryKey,
    queryFn: () => categoryService.getAll(userId),
    enabled: Boolean(userId),
  });

  const categories = query.data ?? [];

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  const createMutation = useMutation({
    mutationFn: (input: { name: string; type: 'income' | 'expense'; color: string }) =>
      categoryService.create(userId, input.name, input.type, input.color),
    onMutate: async ({ name, type, color }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Category[]>(queryKey);
      const optimistic: Category = {
        id: `temp-${Date.now()}`,
        userId,
        name,
        type,
        color,
        isCustom: true,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<Category[]>(queryKey, (old = []) => [...old, optimistic]);
      return { previous, optimistic };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (created, _input, context) => {
      if (context?.optimistic) {
        queryClient.setQueryData<Category[]>(queryKey, (old = []) =>
          old.map((c) => (c.id === context.optimistic.id ? created : c))
        );
      }
    },
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Category> }) =>
      categoryService.update(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Category[]>(queryKey);
      queryClient.setQueryData<Category[]>(queryKey, (old = []) =>
        old.map((c) => (c.id === id ? { ...c, ...updates } : c))
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => categoryService.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Category[]>(queryKey);
      queryClient.setQueryData<Category[]>(queryKey, (old = []) => old.filter((c) => c.id !== id));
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
    (name: string, type: 'income' | 'expense', color: string) =>
      createMutation.mutateAsync({ name, type, color }),
    [createMutation]
  );

  const update = useCallback(
    (id: string, updates: Partial<Category>) => updateMutation.mutateAsync({ id, updates }),
    [updateMutation]
  );

  const remove = useCallback((id: string) => deleteMutation.mutateAsync(id), [deleteMutation]);

  return {
    categories,
    loading: query.isLoading || createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
    add,
    update,
    remove,
  };
};