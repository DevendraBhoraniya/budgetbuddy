import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addMonths } from '@/utils/dateHelpers';
import { BillReminder, Currency } from '../types';
import { billReminderService } from '../services/billReminder.service';
import { useCrud } from './useCrud';

const billReminderCrudService = {
  getAll: (userId: string) => billReminderService.getAll(userId),
  create: (userId: string, input: { name: string; amount: number; dueDate: string; currency: Currency; repeatMonthly: boolean }) =>
    billReminderService.create(userId, input.name, input.amount, input.dueDate, input.currency, input.repeatMonthly),
  update: (id: string, updates: Partial<BillReminder>) => billReminderService.update(id, updates),
  delete: (id: string) => billReminderService.delete(id),
  restore: (id: string) => billReminderService.restore(id),
};

export const useBillReminders = (userId: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['bill_reminders', userId] as const;
  const { items: reminders, ...crud } = useCrud(billReminderCrudService, queryKey, userId, 'bill reminder');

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
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    reminders,
    ...crud,
    add: (name: string, amount: number, dueDate: string, currency: Currency, repeatMonthly: boolean) =>
      crud.add({ name, amount, dueDate, currency, repeatMonthly }),
    togglePaid: (id: string) => togglePaidMutation.mutateAsync(id),
  };
};
