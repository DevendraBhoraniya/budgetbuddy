import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useBudgets } from '@/hooks/useBudgets';
import { useTransactions } from '@/hooks/useTransactions';
import { BudgetForm } from '@/components/forms/budget-form';
import { BudgetProgress } from '@/components/lists/budget-progress';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus } from '@/components/ui/icon';
import { formatConverted } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { sumConverted } from '@/lib/currency';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export const Budgets = () => {
  const { user } = useAuth();
  const { currency: appCurrency, convert } = useCurrency();
  const { budgets, add, remove, loading } = useBudgets(user?.id ?? '');
  const { transactions } = useTransactions(user?.id ?? '');

  const [open, setOpen] = useState(false);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const spentForBudget = (categoryId?: string): number | null => {
    const expenses = transactions
      .filter((t) => t.type === 'expense' && t.date.slice(0, 7) === currentMonth)
      .filter((t) => !categoryId || t.categoryId === categoryId);
    return sumConverted(expenses.map((t) => convert(t.amount, t.currency)));
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Monthly Budgets</h1>
          <p className="text-body text-muted mt-1">Track your monthly spending limits</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> Add Budget
        </Button>
      </div>

      {loading && <p className="text-body text-muted" role="status">Loading budgets…</p>}

      {!loading && budgets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary-light text-primary">
              <Plus className="h-8 w-8" />
            </div>
            <h3 className="text-h3 font-semibold mb-2">No budgets yet</h3>
            <p className="text-body text-muted mb-6">Set monthly spending limits to track your budget.</p>
            <Button onClick={() => setOpen(true)}>Add Budget</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {budgets.map((b) => {
            const limit = convert(b.totalLimit, b.currency);
            return (
              <Card key={b.id} className="p-5">
                <CardContent className="p-0 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-h3 font-semibold">{b.month}</span>
                    <span className="text-h3 font-bold text-mono">
                      {formatConverted(limit, appCurrency)}
                    </span>
                  </div>
                  <BudgetProgress
                    category="Monthly Limit"
                    spent={spentForBudget(b.categoryId)}
                    limit={limit}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void remove(b.id).catch(() => undefined)}
                    className="w-full"
                  >
                    Delete
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Budget</DialogTitle>
          </DialogHeader>
          <BudgetForm
            defaultValues={{ month: currentMonth, totalLimit: 0, currency: user.currency }}
            onSubmit={async (data) => {
              await add(data.month, data.totalLimit, data.currency);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};
