import { useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTransactions } from '@/hooks/useTransactions';
import { useBudgets } from '@/hooks/useBudgets';
import { useSavingsGoals } from '@/hooks/useSavingsGoals';
import { useBillReminders } from '@/hooks/useBillReminders';
import { useCategories } from '@/hooks/useCategories';
import { BalanceCard } from '@/components/BalanceCard';
import { ChartPanel } from '@/components/charts/chart-panel';
import { TransactionTable } from '@/components/lists/transaction-table';
import { GoalCard } from '@/components/lists/goal-card';
import { TransactionForm } from '@/components/forms/transaction-form';
import type { TransactionFormData } from '@/utils/validators';
import { RATES_UNAVAILABLE, formatCurrency, formatConverted } from '@/utils/formatters';
import { todayISO } from '@/utils/dateHelpers';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { sumConverted } from '@/lib/currency';
import { Bell, ArrowRight, Plus } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

const dayKey = (value: string) => value.slice(0, 10);

export const Dashboard = () => {
  const { user } = useAuth();
  const { navigate } = useNavigation();
  const { currency: appCurrency, convert } = useCurrency();
  const { transactions, add: addTransaction, loading: transactionsLoading, error: transactionsError } = useTransactions(user?.id ?? '');
  const { budgets, loading: budgetsLoading, error: budgetsError } = useBudgets(user?.id ?? '');
  const { goals, add: addGoal, loading: goalsLoading, error: goalsError } = useSavingsGoals(user?.id ?? '');
  const { reminders: bills, loading: billsLoading, error: billsError } = useBillReminders(user?.id ?? '');
  const { categories } = useCategories(user?.id ?? '');

  const [transactionDialogOpen, setTransactionDialogOpen] = useState(false);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [goalForm, setGoalForm] = useState({ name: '', targetAmount: '', targetDate: '' });
  const [goalSubmitting, setGoalSubmitting] = useState(false);
  const [goalError, setGoalError] = useState('');

  const currentMonth = new Date().toISOString().slice(0, 7);

  const convertedTransactions = useMemo(
    () =>
      transactions.map((t) => ({
        transaction: t,
        amount: convert(t.amount, t.currency),
        day: dayKey(t.date),
      })),
    [transactions, convert]
  );

  const totals = useMemo(() => {
    const sum = (list: typeof convertedTransactions) => sumConverted(list.map((x) => x.amount));
    const allIncome = sum(convertedTransactions.filter((x) => x.transaction.type === 'income'));
    const allExpense = sum(convertedTransactions.filter((x) => x.transaction.type === 'expense'));
    const month = convertedTransactions.filter((x) => x.day.startsWith(currentMonth));
    const income = sum(month.filter((x) => x.transaction.type === 'income'));
    const expense = sum(month.filter((x) => x.transaction.type === 'expense'));
    return {
      allIncome,
      allExpense,
      allBalance: allIncome === null || allExpense === null ? null : allIncome - allExpense,
      income,
      expense,
      netFlow: income === null || expense === null ? null : income - expense,
    };
  }, [convertedTransactions, currentMonth]);

  const chartData = useMemo(() => {
    const byDate: Record<string, { income: number; expense: number }> = {};
    const today = new Date();
    for (let offset = 29; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      byDate[d.toISOString().slice(0, 10)] = { income: 0, expense: 0 };
    }
    for (const item of convertedTransactions) {
      if (!byDate[item.day] || item.amount === null) continue;
      byDate[item.day][item.transaction.type] += item.amount;
    }
    return Object.entries(byDate).map(([date, vals]) => ({ date, ...vals }));
  }, [convertedTransactions]);

  const budgetRows = useMemo(() => {
    const currentExpenses = convertedTransactions.filter(
      (x) => x.day.startsWith(currentMonth) && x.transaction.type === 'expense'
    );
    return budgets.slice(0, 5).map((budget) => {
      const matching = budget.categoryId
        ? currentExpenses.filter((x) => x.transaction.categoryId === budget.categoryId)
        : currentExpenses;
      const spent = sumConverted(matching.map((x) => x.amount));
      const limit = convert(budget.totalLimit, budget.currency);
      const categoryName = budget.categoryId
        ? categories.find((c) => c.id === budget.categoryId)?.name
        : undefined;
      return { budget, spent, limit, categoryName };
    });
  }, [budgets, categories, convertedTransactions, currentMonth, convert]);

  const upcomingBills = useMemo(
    () =>
      bills
        .filter((b) => !b.isPaid)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [bills]
  );

  const isLoading = transactionsLoading || budgetsLoading || goalsLoading || billsLoading;
  const firstError = transactionsError || budgetsError || goalsError || billsError;

  const handleAddTransaction = async (data: TransactionFormData) => {
    const input = {
      ...data,
      amount: parseFloat(data.amount),
      date: data.date ?? todayISO(),
      categoryName: categories.find((c) => c.id === data.categoryId)?.name ?? '',
    };
    await addTransaction(input);
    setTransactionDialogOpen(false);
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoalError('');
    setGoalSubmitting(true);
    try {
      await addGoal(goalForm.name, parseFloat(goalForm.targetAmount), goalForm.targetDate);
      setGoalForm({ name: '', targetAmount: '', targetDate: '' });
      setGoalDialogOpen(false);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Failed to save savings goal. Please try again.');
    } finally {
      setGoalSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <div className="container-page py-6 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Dashboard</h1>
          <p className="text-body-sm text-muted mt-1">Welcome back, {user.fullName.split(' ')[0]}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Current month: {currentMonth}</Badge>
          <Button variant="secondary" size="sm" onClick={() => setTransactionDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </div>
      </div>

      {firstError && (
        <div className="p-3 rounded-lg bg-error-light border border-error/20 text-error-foreground text-sm" role="alert">
          Some dashboard data could not be loaded. Please refresh the page.
        </div>
      )}
      {isLoading && (
        <p className="text-body-sm text-muted" role="status">Loading your dashboard…</p>
      )}

      <BalanceCard
        balance={totals.allBalance}
        income={totals.allIncome}
        expense={totals.allExpense}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Spending Overview</CardTitle>
          </CardHeader>
          <CardContent className="p-0 h-[350px]">
            <ChartPanel title="" data={chartData} currency={appCurrency} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Budget Progress</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/budgets')}>
              View budgets <ArrowRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {budgetRows.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-body text-muted mb-4">No budgets yet.</p>
                <Button variant="outline" onClick={() => navigate('/budgets')}>Add Budget</Button>
              </div>
            ) : (
              budgetRows.map(({ budget, spent, limit, categoryName }) => {
                const hasAmounts = spent !== null && limit !== null;
                const progress = hasAmounts && limit > 0 ? (spent / limit) * 100 : 0;
                const isOver = hasAmounts && spent > limit;
                const isNear = !isOver && progress > 80;
                return (
                  <div key={budget.id} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-body-sm font-medium">{categoryName ?? budget.month}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-body-sm text-mono text-foreground">
                          {hasAmounts
                            ? `${formatCurrency(spent, appCurrency)} / ${formatCurrency(limit, appCurrency)}`
                            : RATES_UNAVAILABLE}
                        </span>
                        {(isOver || isNear) && (
                          <Badge variant={isOver ? 'destructive' : 'warning'}>{isOver ? 'Over' : 'Near Limit'}</Badge>
                        )}
                      </div>
                    </div>
                    <div className="h-2 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${isOver ? 'bg-error' : isNear ? 'bg-warning' : 'bg-primary'}`}
                        style={{ width: `${Math.min(progress, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Transactions</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/transactions')}>
              View all <ArrowRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <TransactionTable transactions={transactions.slice(0, 8)} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Savings Goals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {goals.length === 0 ? (
                <p className="text-body text-muted text-center py-4">No savings goals yet.</p>
              ) : (
                goals.slice(0, 3).map((g) => (
                  <GoalCard
                    key={g.id}
                    id={g.id}
                    name={g.name}
                    current={g.currentAmount}
                    target={g.targetAmount}
                    currency={user.currency}
                    targetDate={g.targetDate}
                  />
                ))
              )}
              <Button variant="outline" className="w-full mt-2" onClick={() => { setGoalError(''); setGoalDialogOpen(true); }}>
                Add Goal
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming Bills</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {upcomingBills.length === 0 ? (
                <p className="text-body text-muted text-center py-4">No upcoming unpaid bills.</p>
              ) : (
                upcomingBills.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-3 rounded-lg bg-muted">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary-light text-primary">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-body-sm font-medium">{b.name}</p>
                        <p className="text-caption text-muted">{dayKey(b.dueDate)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-body font-mono font-semibold">
                        {formatConverted(convert(b.amount, b.currency), appCurrency)}
                      </span>
                      <Badge variant="warning">Pending</Badge>
                    </div>
                  </div>
                ))
              )}
              <Button variant="outline" className="w-full mt-2" onClick={() => navigate('/bills')}>
                View All Bills
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={transactionDialogOpen} onOpenChange={setTransactionDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Transaction</DialogTitle>
          </DialogHeader>
          <TransactionForm categories={categories} onSubmit={handleAddTransaction} />
        </DialogContent>
      </Dialog>

      <Dialog open={goalDialogOpen} onOpenChange={setGoalDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Savings Goal</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddGoal} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Goal Name</Label>
              <Input
                type="text"
                value={goalForm.name}
                onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Target Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={goalForm.targetAmount}
                  onChange={(e) => setGoalForm({ ...goalForm, targetAmount: e.target.value })}
                  required
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Target Date</Label>
                <Input
                  type="date"
                  value={goalForm.targetDate}
                  onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
                  required
                />
              </div>
            </div>
            {goalError && <p className="text-sm text-error" role="alert">{goalError}</p>}
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={goalSubmitting}>
                {goalSubmitting ? 'Saving...' : 'Save Goal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};