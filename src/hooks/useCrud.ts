import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Toast } from '@/components/overlays/toast-provider';

export interface CrudService<T extends { id: string }, TCreateInput, TUpdateInput> {
  getAll: (userId: string) => Promise<T[]>;
  create: (userId: string, input: TCreateInput) => Promise<T>;
  update: (id: string, updates: TUpdateInput) => Promise<T>;
  delete: (id: string) => Promise<void>;
}

export interface UseCrudReturn<T extends { id: string }, TCreateInput, TUpdateInput> {
  items: T[];
  loading: boolean;
  isFetching: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
  add: (input: TCreateInput) => Promise<T>;
  update: (id: string, updates: TUpdateInput) => Promise<T>;
  remove: (id: string) => Promise<void>;
}

export function useCrud<T extends { id: string }, TCreateInput, TUpdateInput>(
  service: CrudService<T, TCreateInput, TUpdateInput>,
  queryKey: readonly unknown[],
  userId: string
): UseCrudReturn<T, TCreateInput, TUpdateInput> {
  const queryClient = useQueryClient();

  const query = useQuery<T[]>({
    queryKey,
    queryFn: () => service.getAll(userId),
    enabled: Boolean(userId),
  });
  const items = query.data ?? [];

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  const createMutation = useMutation({
    mutationFn: (input: TCreateInput) => service.create(userId, input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey);
      const optimistic = { id: `temp-${crypto.randomUUID()}`, ...input } as unknown as T;
      queryClient.setQueryData<T[]>(queryKey, (old = []) => [optimistic, ...old]);
      return { previous, optimistic };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error('Update failed. Changes reverted.');
    },
    onSuccess: (created, _input, context) => {
      if (context?.optimistic) {
        queryClient.setQueryData<T[]>(queryKey, (old = []) =>
          old.map((i) => (i.id === context.optimistic.id ? created : i))
        );
      }
    },
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: TUpdateInput }) =>
      service.update(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey);
      queryClient.setQueryData<T[]>(queryKey, (old = []) =>
        old.map((i) => (i.id === id ? { ...i, ...updates } as unknown as T : i))
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error('Update failed. Changes reverted.');
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => service.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey);
      queryClient.setQueryData<T[]>(queryKey, (old = []) => old.filter((i) => i.id !== id));
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error('Update failed. Changes reverted.');
    },
    onSettled: invalidate,
  });

  const refresh = useCallback(async () => {
    await query.refetch();
  }, [query]);

  return {
    items,
    loading:
      query.isLoading ||
      createMutation.isPending ||
      updateMutation.isPending ||
      deleteMutation.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
    add: (input: TCreateInput) => createMutation.mutateAsync(input),
    update: (id: string, updates: TUpdateInput) =>
      updateMutation.mutateAsync({ id, updates }),
    remove: (id: string) => deleteMutation.mutateAsync(id),
  };
}
