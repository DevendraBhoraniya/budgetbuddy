import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Toast } from '@/components/overlays/toast-provider';
import { DELETE_UNDO_WINDOW_MS } from '@/constants';

export interface CrudService<T extends { id: string }, TCreateInput, TUpdateInput> {
  getAll: (userId: string) => Promise<T[]>;
  create: (userId: string, input: TCreateInput) => Promise<T>;
  update: (id: string, updates: TUpdateInput) => Promise<T>;
  delete: (id: string) => Promise<void>;
  restore: (id: string) => Promise<void>;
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
  userId: string,
  entity: string
): UseCrudReturn<T, TCreateInput, TUpdateInput> {
  const queryClient = useQueryClient();
  const label = entity.charAt(0).toUpperCase() + entity.slice(1);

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
      Toast.error(`Could not add ${entity}.`);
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
      Toast.error(`Could not update ${entity}.`);
    },
    onSettled: invalidate,
  });

  const restoreMutation = useMutation({
    mutationFn: ({ id }: { id: string; item?: T }) => service.restore(id),
    onMutate: async ({ id, item }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey);
      if (item) {
        queryClient.setQueryData<T[]>(queryKey, (old = []) =>
          old.some((i) => i.id === id) ? old : [item, ...old]
        );
      }
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error(`Could not restore ${entity}.`);
    },
    onSuccess: () => {
      Toast.success(`${label} restored`);
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => service.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey);
      const removed = previous?.find((i) => i.id === id);
      queryClient.setQueryData<T[]>(queryKey, (old = []) => old.filter((i) => i.id !== id));
      return { previous, removed };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error(`Could not delete ${entity}.`);
    },
    onSuccess: (_result, id, context) => {
      Toast.info(`${label} deleted`, {
        duration: DELETE_UNDO_WINDOW_MS,
        action: {
          label: 'Undo',
          onClick: () => restoreMutation.mutate({ id, item: context?.removed }),
        },
      });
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
