import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Transaction, RecurrencePattern, Currency, PaymentMethod } from '../types';
import { recurringService } from '../services/recurring.service';
import { Toast } from '@/components/overlays/toast-provider';
import { DELETE_UNDO_WINDOW_MS } from '@/constants';

type RecurringData = { templates: Transaction[]; instances: Transaction[] };

type CreateInput = {
  type: 'income' | 'expense';
  amount: number;
  currency: Currency;
  categoryId: string;
  categoryName: string;
  paymentMethod: PaymentMethod;
  note: string;
  date: string;
  recurrencePattern: RecurrencePattern;
  recurrenceEndDate?: string;
};

export const useRecurring = (userId: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['recurring', userId] as const;

  const query = useQuery<RecurringData>({
    queryKey,
    queryFn: async () => {
      // One fetch feeds both lists; two identical requests were auto-cancelled by the PocketBase SDK.
      const all = await recurringService.getAll(userId);
      return { templates: all.filter((t) => t.isRecurring), instances: all };
    },
    enabled: Boolean(userId),
  });

  const templates = query.data?.templates ?? [];
  const instances = query.data?.instances ?? [];

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey });
    // Generated recurring instances are regular transactions too.
    void queryClient.invalidateQueries({ queryKey: ['transactions', userId] });
  }, [queryClient, queryKey, userId]);

  const generateMutation = useMutation({
    mutationFn: () => recurringService.generateInstances(userId),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      return { previous: queryClient.getQueryData<RecurringData>(queryKey) };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error(_err instanceof Error ? _err.message : 'Failed to save recurring transaction.');
    },
    onSuccess: (created) => {
      queryClient.setQueryData<RecurringData>(queryKey, (old) =>
        old ? { ...old, instances: [...old.instances, ...created] } : old
      );
    },
    onSettled: invalidate,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateInput) => recurringService.create(userId, input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<RecurringData>(queryKey);
      const optimistic: Transaction = {
        id: `temp-${crypto.randomUUID()}`,
        userId,
        type: input.type,
        amount: input.amount,
        currency: input.currency,
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        paymentMethod: input.paymentMethod,
        note: input.note,
        date: input.date,
        isRecurring: true,
        recurrencePattern: input.recurrencePattern,
        recurrenceEndDate: input.recurrenceEndDate,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      queryClient.setQueryData<RecurringData>(queryKey, (old) =>
        old ? { ...old, templates: [...old.templates, optimistic] } : old
      );
      return { previous, optimistic };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error(_err instanceof Error ? _err.message : 'Failed to save recurring transaction.');
    },
    onSuccess: (created, _input, context) => {
      if (context?.optimistic) {
        queryClient.setQueryData<RecurringData>(queryKey, (old) =>
          old
            ? { ...old, templates: old.templates.map((t) => (t.id === context.optimistic.id ? created : t)) }
            : old
        );
      }
    },
    onSettled: invalidate,
  });

  const restoreMutation = useMutation({
    mutationFn: ({ id, deletedAt }: { id: string; deletedAt: string; template?: Transaction; instances?: Transaction[] }) =>
      recurringService.restore(userId, id, deletedAt),
    onMutate: async ({ template, instances = [] }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<RecurringData>(queryKey);
      queryClient.setQueryData<RecurringData>(queryKey, (old) =>
        old
          ? {
              templates: template && !old.templates.some((t) => t.id === template.id)
                ? [template, ...old.templates]
                : old.templates,
              instances: [
                ...instances.filter((i) => !old.instances.some((t) => t.id === i.id)),
                ...old.instances,
              ],
            }
          : old
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error('Could not restore recurring transaction.');
    },
    onSuccess: () => {
      Toast.success('Recurring transaction restored');
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => recurringService.delete(userId, id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<RecurringData>(queryKey);
      const removedTemplate = previous?.templates.find((t) => t.id === id);
      const removedInstances = previous?.instances.filter((t) => t.id === id || t.parentTransactionId === id) ?? [];
      queryClient.setQueryData<RecurringData>(queryKey, (old) =>
        old
          ? {
              templates: old.templates.filter((t) => t.id !== id),
              instances: old.instances.filter((t) => t.id !== id && t.parentTransactionId !== id),
            }
          : old
      );
      return { previous, removedTemplate, removedInstances };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      Toast.error(_err instanceof Error ? _err.message : 'Failed to delete recurring transaction.');
    },
    onSuccess: (deletedAt, id, context) => {
      Toast.info('Recurring transaction deleted', {
        duration: DELETE_UNDO_WINDOW_MS,
        action: {
          label: 'Undo',
          onClick: () =>
            restoreMutation.mutate({
              id,
              deletedAt,
              template: context?.removedTemplate,
              instances: context?.removedInstances,
            }),
        },
      });
    },
    onSettled: invalidate,
  });

  const refresh = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const generate = useCallback(() => generateMutation.mutateAsync(), [generateMutation]);

  const add = useCallback((input: CreateInput) => createMutation.mutateAsync(input), [createMutation]);

  const remove = useCallback((id: string) => deleteMutation.mutateAsync(id), [deleteMutation]);

  return {
    templates,
    instances,
    loading:
      query.isLoading ||
      generateMutation.isPending ||
      createMutation.isPending ||
      deleteMutation.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
    generate,
    add,
    remove,
  };
};