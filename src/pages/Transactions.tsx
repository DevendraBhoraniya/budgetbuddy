import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { TransactionForm } from '@/components/forms/transaction-form';
import { TransactionTable } from '@/components/lists/transaction-table';
import { EmptyState } from '@/components/data-display/empty-state';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Search, Plus } from '@/components/ui/icon';
import { todayISO } from '@/utils/dateHelpers';
import { Transaction } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export const Transactions = () => {
  const { user } = useAuth();
  const { transactions, add, update, remove, loading } = useTransactions(user?.id ?? '');
  const { categories } = useCategories(user?.id ?? '');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');

  if (!user) return null;

  const filtered = transactions.filter((t) => {
    const matchesSearch =
      t.categoryName.toLowerCase().includes(search.toLowerCase()) ||
      t.note.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === 'all' || t.type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Transactions</h1>
          <p className="text-body text-muted mt-1">{filtered.length} transaction(s)</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative w-full sm:w-72 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search category or note..."
                className="pl-10 h-10"
              />
            </div>
          </div>
          <Select value={filterType} onValueChange={(v: string) => setFilterType(v as 'all' | 'income' | 'expense')}>
            <SelectTrigger className="h-10 w-full sm:w-auto shrink-0">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="income">Income</SelectItem>
              <SelectItem value="expense">Expense</SelectItem>
            </SelectContent>
          </Select>
          {loading && <Button disabled>Saving...</Button>}
          {!loading && (
            <Button onClick={() => { setEditing(null); setOpen(true); }} size="default">
              <Plus className="h-4 w-4 mr-2" /> Add Transaction
            </Button>
          )}
        </div>
      </div>

      {filtered.length > 0 ? (
        <Card>
          <CardContent className="p-0">
            <TransactionTable
              transactions={filtered}
              onEdit={(t) => { setEditing(t); setOpen(true); }}
              onDelete={(id) => { remove(id); }}
            />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          title="No transactions yet"
          description="Start by adding your first income or expense."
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