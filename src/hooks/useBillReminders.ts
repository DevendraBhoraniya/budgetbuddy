import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BillReminder } from '../types';
import { billReminderService } from '../services/billReminder.service';
import { addMonths } from '@/utils/dateHelpers';

export const useBillReminders = (userId: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['bill_reminders', userId] as const;
  const query = useQuery<BillReminder[]>({
    queryKey,
    queryFn: () => billReminderService.getAll(userId),
    enabled: Boolean(userId),
  });
  const reminders = query.data ?? [];

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  const createMutation = useMutation({
    mutationFn: (input: { name: string; amount: number; dueDate: string; currency: string; repeatMonthly: boolean }) =>
      billReminderService.create(userId, input.name, input.amount, input.dueDate, input.currency, input.repeatMonthly),
    onMutate: async ({ name, amount, dueDate, currency, repeatMonthly }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BillReminder[]>(queryKey);
      const optimistic: BillReminder = {
        id: `temp-${Date.now()}`,
        userId,
        name,
        amount,
        dueDate,
        currency: currency as any,
        isPaid: false,
        repeatMonthly,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<BillReminder[]>(queryKey, (old = []) => [...old, optimistic]);
      return { previous, optimistic };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (created, _input, context) => {
      if (context?.optimistic) {
        queryClient.setQueryData<BillReminder[]>(queryKey, (old = []) =>
          old.map((r) => (r.id === context.optimistic.id ? created : r))
        );
      }
    },
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<BillReminder> }) =>
      billReminderService.update(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BillReminder[]>(queryKey);
      queryClient.setQueryData<BillReminder[]>(queryKey, (old = []) =>
        old.map((r) => (r.id === id ? { ...r, ...updates } : r))
      );
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => billReminderService.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BillReminder[]>(queryKey);
      queryClient.setQueryData<BillReminder[]>(queryKey, (old = []) => old.filter((r) => r.id !== id));
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: invalidate,
  });

  const togglePaidMutation = useMutation({
    mutationFn: (id: string) => billReminderService.togglePaid(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BillReminder[]>(queryKey);
      queryClient.setQueryData<BillReminder[]>(queryKey, (old = []) =>
        old.map((r) => {
          if (r.id !== id) return r;
          return !r.isPaid && r.repeatMonthly
            ? { ...r, dueDate: addMonths(r.dueDate, 1) }
            : { ...r, isPaid: !r.isPaid };
        })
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
    (name: string, amount: number, dueDate: string, currency: string, repeatMonthly: boolean) =>
      createMutation.mutateAsync({ name, amount, dueDate, currency, repeatMonthly }),
    [createMutation]
  );

  const update = useCallback(
    (id: string, updates: Partial<BillReminder>) => updateMutation.mutateAsync({ id, updates }),
    [updateMutation]
  );

  const remove = useCallback((id: string) => deleteMutation.mutateAsync(id), [deleteMutation]);
  const togglePaid = useCallback((id: string) => togglePaidMutation.mutateAsync(id), [togglePaidMutation]);

  return {
    reminders,
    loading:
      query.isLoading ||
      createMutation.isPending ||
      updateMutation.isPending ||
      deleteMutation.isPending ||
      togglePaidMutation.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
    add,
    update,
    remove,
    togglePaid,
  };
};