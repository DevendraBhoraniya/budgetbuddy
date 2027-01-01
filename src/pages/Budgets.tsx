import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useBudgets } from '@/hooks/useBudgets';
import { useTransactions } from '@/hooks/useTransactions';
import { BudgetForm } from '@/components/forms/budget-form';
import { BudgetProgress } from '@/components/lists/budget-progress';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/data-display/empty-state';
import { CardSkeleton } from '@/components/data-display/skeleton';
import { ConfirmDialog } from '@/components/overlays/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Plus } from '@/components/ui/icon';
import { formatConverted } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOnline } from '@/hooks/useOnline';
import { spentForBudget } from '@/utils/budget';
import { addMonths, currentMonthISO, formatMonth } from '@/utils/dateHelpers';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export const Budgets = () => {
  const { user } = useAuth();
  const online = useOnline();
  const { currency: appCurrency, convert } = useCurrency();
  const { budgets, add, remove, loading } = useBudgets(user?.id ?? '');
  const months = budgets.map((b) => b.month).sort();
  const { transactions } = useTransactions(user?.id ?? '', {
    from: months[0] ? `${months[0]}-01` : undefined,
    before: months.length ? `${addMonths(`${months[months.length - 1]}-01`, 1)}-01` : undefined,
    enabled: months.length > 0,
  });

  const [open, setOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; month: string } | null>(null);

  const currentMonth = currentMonthISO();

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Monthly Budgets</h1>
          <p className="text-body text-muted mt-1">Track your monthly spending limits</p>
        </div>
        <Button onClick={() => setOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Add Budget
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading budgets">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : budgets.length === 0 ? (
        <EmptyState
          title="No budgets yet"
          description="Set monthly spending limits to track your budget"
          offline={!online}
          action={{ label: 'Add Budget', onClick: () => setOpen(true) }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {budgets.map((b) => {
            const limit = convert(b.totalLimit, b.currency);
            return (
              <Card key={b.id} className="flex flex-col p-5">
                <CardContent className="flex flex-1 flex-col gap-4 p-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-h3">{formatMonth(b.month)}</span>
                    <span className="text-h3 text-mono">
                      {formatConverted(limit, appCurrency)}
                    </span>
                  </div>
                  <BudgetProgress
                    category="Monthly Limit"
                    spent={spentForBudget(transactions, b.month, b.categoryId, convert)}
                    limit={limit}
                    alertThreshold={b.alertThreshold}
                  />
                  <div className="mt-auto flex justify-end border-t border-border-subtle pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPendingDelete({ id: b.id, month: b.month })}
                      className="text-error-foreground hover:bg-error-light hover:text-error-foreground"
                    >
                      Delete
                    </Button>
                  </div>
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
            defaultValues={{ month: currentMonth, totalLimit: 0, currency: appCurrency }}
            onSubmit={async (data) => {
              await add(data.month, data.totalLimit, data.currency);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Delete the ${pendingDelete ? formatMonth(pendingDelete.month) : ''} budget?`}
        description="The spending limit for this month will be removed. Your transactions are not affected. This cannot be undone."
        confirmLabel="Delete budget"
        onConfirm={() => {
          if (!pendingDelete) return;
          void remove(pendingDelete.id).catch(() => undefined);
          setPendingDelete(null);
        }}
        onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
      />
    </div>
  );
};
