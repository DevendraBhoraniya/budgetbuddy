import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { TransactionForm } from '@/components/forms/transaction-form';
import { TransactionTable } from '@/components/lists/transaction-table';
import { EmptyState } from '@/components/data-display/empty-state';
import { TableSkeleton } from '@/components/data-display/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Search, Plus } from '@/components/ui/icon';
import { todayISO } from '@/utils/dateHelpers';
import { Transaction } from '@/types';
import { Toast } from '@/components/overlays/toast-provider';
import { DELETE_UNDO_WINDOW_MS } from '@/constants';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useOnline } from '@/hooks/useOnline';

const TRANSACTIONS_PER_PAGE = 20;

export const Transactions = () => {
  const { user } = useAuth();
  const online = useOnline();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const debouncedSearch = useDebounce(search, 300);
  const { transactions, totalItems, totalPages, add, update, remove, restore, loading, isFetching } = useTransactions(
    user?.id ?? '',
    { search: debouncedSearch.trim(), type: filterType, page, perPage: TRANSACTIONS_PER_PAGE }
  );
  const { categories } = useCategories(user?.id ?? '');

  useEffect(() => {
    if (totalPages > 0 && page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  if (!user) return null;

  const handleDelete = (id: string) => {
    const txn = transactions.find((t) => t.id === id);
    void remove(id)
      .then(() => {
        Toast.info('Transaction deleted', {
          duration: DELETE_UNDO_WINDOW_MS,
          action: {
            label: 'Undo',
            onClick: () => {
              void restore(id, txn)
                .then(() => Toast.success('Transaction restored'))
                .catch(() => Toast.error('Could not restore transaction'));
            },
          },
        });
      })
      .catch(() => Toast.error('Could not delete transaction'));
  };

  const hasFilters = search.trim() !== '' || filterType !== 'all';
  const firstRow = totalItems === 0 ? 0 : (page - 1) * TRANSACTIONS_PER_PAGE + 1;
  const lastRow = Math.min(page * TRANSACTIONS_PER_PAGE, totalItems);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Transactions</h1>
          <p className="text-body text-muted mt-1">{totalItems} {totalItems === 1 ? 'transaction' : 'transactions'}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative w-full sm:w-72 shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search"
              aria-label="Search transactions"
              className="h-10 pl-10"
            />
          </div>
          <Select value={filterType} onValueChange={(v: string) => { setFilterType(v as 'all' | 'income' | 'expense'); setPage(1); }}>
            <SelectTrigger className="h-10 w-full sm:w-auto shrink-0" aria-label="Filter by type">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="income">Income</SelectItem>
              <SelectItem value="expense">Expense</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={() => { setEditing(null); setOpen(true); }} disabled={loading} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" /> Add Transaction
          </Button>
        </div>
      </div>

      {loading && transactions.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <TableSkeleton rows={6} />
          </CardContent>
        </Card>
      ) : transactions.length > 0 ? (
        <Card>
          <CardContent className="p-0">
            <TransactionTable
              transactions={transactions}
              onEdit={(t) => { setEditing(t); setOpen(true); }}
              onDelete={handleDelete}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-t border-border-subtle">
              <p className="text-body text-muted">
                Showing {firstRow}-{lastRow} of {totalItems} transactions (page {totalPages === 0 ? 0 : page} of {totalPages})
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1 || isFetching} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages || isFetching} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          title={hasFilters ? 'No matching transactions' : 'No transactions yet'}
          description={hasFilters ? 'Try a different search or type filter.' : 'Start by adding your first income or expense.'}
          offline={!online && !hasFilters}
          action={{
            label: 'Add Transaction',
            onClick: () => { setEditing(null); setOpen(true); },
          }}
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Transaction' : 'Add Transaction'}</DialogTitle>
          </DialogHeader>
          <TransactionForm
            categories={categories}
            defaultValues={editing ? {
              type: editing.type,
              amount: String(editing.amount),
              currency: editing.currency,
              categoryId: editing.categoryId,
              paymentMethod: editing.paymentMethod,
              note: editing.note,
              date: editing.date,
            } : undefined}
            onSubmit={async (data) => {
              const input = {
                ...data,
                amount: parseFloat(data.amount),
                date: data.date ?? todayISO(),
                categoryName: categories.find((c) => c.id === data.categoryId)?.name ?? '',
              };
              if (editing) await update(editing.id, input);
              else await add(input);
              setEditing(null);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};