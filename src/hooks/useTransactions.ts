import { useState, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Transaction, TransactionInput } from '../types';
import { transactionService, type TransactionPage, type TransactionQuery } from '../services/transaction.service';
import { useCurrency } from '../contexts/CurrencyContext';
import { sumConverted } from '../lib/currency';

const EMPTY_PAGE: TransactionPage = { items: [], totalItems: 0, totalPages: 0 };

export const useTransactions = (userId: string, filters: TransactionQuery = {}) => {
  const { convert } = useCurrency();
  const queryClient = useQueryClient();
  const { from, before, limit, search, type, page, perPage, enabled = true } = filters;
  const paged = Boolean(page && perPage);
  const queryKey = [
    'transactions',
    userId,
    from ?? '',
    before ?? '',
    limit ?? 0,
    search ?? '',
    type ?? '',
    page ?? 0,
    perPage ?? 0,
  ] as const;
  const [deletedId, setDeletedId] = useState<string | null>(null);

  const query = useQuery<TransactionPage>({
    queryKey,
    queryFn: async () => {
      if (!paged) {
        const items = await transactionService.getAll(userId, { from, before, limit });
        return { items, totalItems: items.length, totalPages: 1 };
      }
      return transactionService.getPage(userId, { from, before, limit, search, type, page, perPage });
    },
    enabled: Boolean(userId) && enabled,
  });
  const transactions = query.data?.items ?? [];
  const totalItems = query.data?.totalItems ?? 0;
  const totalPages = query.data?.totalPages ?? 0;

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, queryKey]);

  const createMutation = useMutation({
    networkMode: 'always',
    mutationFn: (input: TransactionInput) =>
      transactionService.create(userId, input),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      return { previous: queryClient.getQueryData<TransactionPage>(queryKey) };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (created) => {
      queryClient.setQueryData<TransactionPage>(queryKey, (old = EMPTY_PAGE) => ({
        ...old,
        items: [created, ...old.items],
        totalItems: old.totalItems + 1,
      }));
    },
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    networkMode: 'always',
    mutationFn: ({ id, updates }: { id: string; updates: Partial<TransactionInput> }) =>
      transactionService.update(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TransactionPage>(queryKey);
      queryClient.setQueryData<TransactionPage>(queryKey, (old = EMPTY_PAGE) => ({
        ...old,
        items: old.items.map((t) =>
          t.id === id ? { ...t, ...updates, amount: updates.amount ?? t.amount, currency: updates.currency ?? t.currency } : t
        ),
      }));
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (updated, { id }) => {
      queryClient.setQueryData<TransactionPage>(queryKey, (old = EMPTY_PAGE) => ({
        ...old,
        items: old.items.map((t) => (t.id === id ? { ...t, ...updated } : t)),
      }));
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    networkMode: 'always',
    mutationFn: async (id: string) => {
      const txn = (queryClient.getQueryData<TransactionPage>(queryKey)?.items ?? []).find((t) => t.id === id);
      await transactionService.delete(id);
      return txn;
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TransactionPage>(queryKey);
      setDeletedId(id);
      queryClient.setQueryData<TransactionPage>(queryKey, (old = EMPTY_PAGE) => ({
        ...old,
        items: old.items.filter((t) => t.id !== id),
        totalItems: Math.max(0, old.totalItems - 1),
      }));
      return { previous, id };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      setDeletedId(null);
    },
    onSettled: invalidate,
  });

  const undoMutation = useMutation({
    networkMode: 'always',
    mutationFn: (id: string) => transactionService.undoDelete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TransactionPage>(queryKey);
      setDeletedId(null);
      return { previous, id };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      if (context?.id) setDeletedId(context.id);
    },
    onSettled: invalidate,
  });

  const refresh = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const add = useCallback(
    (input: TransactionInput) => createMutation.mutateAsync(input),
    [createMutation]
  );

  const update = useCallback(
    (id: string, updates: Partial<TransactionInput>) => updateMutation.mutateAsync({ id, updates }),
    [updateMutation]
  );

  const remove = useCallback((id: string) => deleteMutation.mutateAsync(id), [deleteMutation]);

  const undo = useCallback(async () => {
    if (!deletedId) return;
    await undoMutation.mutateAsync(deletedId);
  }, [deletedId, undoMutation]);

  const sum = (items: Transaction[]) => sumConverted(items.map((t) => convert(t.amount, t.currency)));
  const balance = sum(transactions);
  const income = sum(transactions.filter((t) => t.type === 'income'));
  const expense = sum(transactions.filter((t) => t.type === 'expense'));

  return {
    transactions,
    totalItems,
    totalPages,
    loading:
      query.isLoading ||
      createMutation.isPending ||
      updateMutation.isPending ||
      deleteMutation.isPending ||
      undoMutation.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
    add,
    update,
    remove,
    undo,
    deletedId,
    balance,
    income,
    expense,
  };
};
