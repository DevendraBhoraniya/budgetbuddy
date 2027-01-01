import { useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { offlineEmptyMessage } from '@/utils/sync';
import { useTransactions } from '@/hooks/useTransactions';
import { useBudgets } from '@/hooks/useBudgets';
import { useSavingsGoals } from '@/hooks/useSavingsGoals';
import { useBillReminders } from '@/hooks/useBillReminders';
import { useCategories } from '@/hooks/useCategories';
import { BalanceCard } from '@/components/BalanceCard';
import { ChartPanel } from '@/components/charts/chart-panel';
import { GoalCard } from '@/components/lists/goal-card';
import { StatusBanner } from '@/components/data-display/status-banner';
import { ChangeCaption } from '@/components/data-display/change-caption';
import { CardSkeleton, Skeleton } from '@/components/data-display/skeleton';
import { FormError } from '@/components/forms/form-error';
import { TransactionForm } from '@/components/forms/transaction-form';
import type { TransactionFormData } from '@/utils/validators';
import { RATES_UNAVAILABLE, formatCurrency, formatConverted } from '@/utils/formatters';
import { currentMonthISO, formatDate, formatMonth, monthKeyOffset, toDateKey, todayISO } from '@/utils/dateHelpers';
import { budgetProgress, spentForBudget } from '@/utils/budget';
import { Progress } from '@/components/ui/progress';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { sumConverted } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { Bell, ArrowRight, Plus } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  const online = useOnline();
  const { navigate } = useNavigation();
  const { currency: appCurrency, convert } = useCurrency();
  const { transactions, add: addTransaction, loading: transactionsLoading, error: transactionsError } = useTransactions(user?.id ?? '');
  const { budgets, loading: budgetsLoading, error: budgetsError } = useBudgets(user?.id ?? '');
  const { goals, add: addGoal, addAmount, loading: goalsLoading, error: goalsError } = useSavingsGoals(user?.id ?? '');
  const { reminders: bills, loading: billsLoading, error: billsError } = useBillReminders(user?.id ?? '');
  const { categories } = useCategories(user?.id ?? '');

  const [transactionDialogOpen, setTransactionDialogOpen] = useState(false);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [goalForm, setGoalForm] = useState({ name: '', targetAmount: '', targetDate: '' });
  const [goalSubmitting, setGoalSubmitting] = useState(false);
  const [goalError, setGoalError] = useState('');

  const currentMonth = currentMonthISO();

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
    const previousMonth = monthKeyOffset(currentMonth, -1);
    const previous = convertedTransactions.filter((x) => x.day.startsWith(previousMonth));
    const prevIncome = sum(previous.filter((x) => x.transaction.type === 'income'));
    const prevExpense = sum(previous.filter((x) => x.transaction.type === 'expense'));
    return {
      allIncome,
      allExpense,
      allBalance: allIncome === null || allExpense === null ? null : allIncome - allExpense,
      income,
      expense,
      netFlow: income === null || expense === null ? null : income - expense,
      prevIncome,
      prevExpense,
      prevNetFlow: prevIncome === null || prevExpense === null ? null : prevIncome - prevExpense,
    };
  }, [convertedTransactions, currentMonth]);

  const previousMonth = monthKeyOffset(currentMonth, -1);

  const chartData = useMemo(() => {
    const byDate: Record<string, { income: number; expense: number }> = {};
    const today = new Date();
    for (let offset = 29; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      byDate[toDateKey(d)] = { income: 0, expense: 0 };
    }
    for (const item of convertedTransactions) {
      if (!byDate[item.day] || item.amount === null) continue;
      byDate[item.day][item.transaction.type] += item.amount;
    }
    return Object.entries(byDate).map(([date, vals]) => ({ date, ...vals }));
  }, [convertedTransactions]);

  const budgetRows = useMemo(() => {
    return budgets
      .filter((budget) => budget.month === currentMonth)
      .slice(0, 5)
      .map((budget) => {
      const spent = spentForBudget(transactions, budget.month, budget.categoryId, convert);
      const limit = convert(budget.totalLimit, budget.currency);
      const categoryName = budget.categoryId
        ? categories.find((c) => c.id === budget.categoryId)?.name
        : undefined;
      return { budget, spent, limit, categoryName };
    });
  }, [budgets, categories, transactions, currentMonth, convert]);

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
    if (!user) return;
    setGoalError('');
    setGoalSubmitting(true);
    try {
      await addGoal(goalForm.name, parseFloat(goalForm.targetAmount), goalForm.targetDate, appCurrency);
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Dashboard</h1>
          <p className="text-body-sm text-muted mt-1">{formatMonth(currentMonth)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setTransactionDialogOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </div>
      </div>

      {!online ? (
        <StatusBanner variant="warning">Device is offline. Showing data saved on this device.</StatusBanner>
      ) : firstError && (
        <StatusBanner variant="error">Some dashboard data could not be loaded. Please refresh the page.</StatusBanner>
      )}
      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-3" role="status" aria-label="Loading your dashboard">
          <CardSkeleton className="sm:col-span-3" />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      )}

      {!isLoading && <>
      <BalanceCard
        balance={totals.allBalance}
        income={totals.allIncome}
        expense={totals.allExpense}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Income this month', value: totals.income, prev: totals.prevIncome, goodWhenDown: false, signed: false },
          { label: 'Expense this month', value: totals.expense, prev: totals.prevExpense, goodWhenDown: true, signed: false },
          { label: 'Net this month', value: totals.netFlow, prev: totals.prevNetFlow, goodWhenDown: false, signed: true },
        ].map((row) => (
            <Card key={row.label}>
              <CardContent className="p-5">
                <p className="text-caption text-muted">{row.label}</p>
                <p className="mt-1 text-h3 text-mono text-foreground">
                  {row.signed && row.value !== null && row.value >= 0 ? '+' : ''}
                  {formatConverted(row.value, appCurrency)}
                </p>
                <ChangeCaption value={row.value} previous={row.prev} previousLabel={formatMonth(previousMonth)} goodWhenDown={row.goodWhenDown} />
              </CardContent>
            </Card>
          ))}
      </div>
      </>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader>
            <CardTitle>Spending Overview</CardTitle>
          </CardHeader>
          <CardContent className="p-0 pt-2">
            {isLoading ? <div className="h-72 p-5"><Skeleton className="h-full w-full" /></div> : <ChartPanel data={chartData} currency={appCurrency} className="h-72 w-full" />}
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-5">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle>Recent Transactions</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/transactions')}>
              View all <ArrowRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {transactionsLoading ? (
              <div className="space-y-3 p-5" role="status" aria-label="Loading transactions">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : transactions.length === 0 ? (
              <p className="py-8 text-center text-body text-muted">
                {online ? 'No transactions yet' : offlineEmptyMessage('transactions')}
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {transactions.slice(0, 4).map((t, index) => {
                  const amount = convert(t.amount, t.currency);
                  return (
                    <li
                      key={t.id}
                      className={cn('flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-surface-hover', index < 6 && 'animate-list-in')}
                      style={index < 6 ? { animationDelay: `${Math.min(index, 5) * 40}ms` } : undefined}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-body-sm font-medium text-foreground">{t.categoryName}</p>
                        <p className="truncate text-caption text-muted">
                          {formatDate(t.date)}{t.note ? ` · ${t.note}` : ''}
                        </p>
                      </div>
                      <span className={`shrink-0 text-body-sm text-mono ${t.type === 'income' ? 'text-success-foreground' : 'text-error-foreground'}`}>
                        {amount === null
                          ? RATES_UNAVAILABLE
                          : `${t.type === 'income' ? '+' : '-'}${formatCurrency(amount, appCurrency)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle>Budget Progress</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/budgets')}>
              View budgets <ArrowRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {budgetsLoading ? (
              <div className="space-y-4" role="status" aria-label="Loading budgets">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-2 w-full rounded-full" />
                  </div>
                ))}
              </div>
            ) : budgetRows.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-body text-muted mb-4">
                  {online ? 'No budgets for this month.' : offlineEmptyMessage('budgets')}
                </p>
                <Button variant="outline" onClick={() => navigate('/budgets')}>Add Budget</Button>
              </div>
            ) : (
              budgetRows.map(({ budget, spent, limit, categoryName }) => {
                const { progress, isOver, isNear } = budgetProgress(spent, limit, budget.alertThreshold);
                return (
                  <div key={budget.id} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <span className="text-body-sm font-medium">{categoryName ?? formatMonth(budget.month)}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-body-sm text-mono text-foreground">
                          {spent !== null && limit !== null
                            ? `${formatCurrency(spent, appCurrency)} / ${formatCurrency(limit, appCurrency)}`
                            : RATES_UNAVAILABLE}
                        </span>
                        {(isOver || isNear) && (
                          <span className={`flex items-center gap-1.5 font-mono text-caption ${isOver ? 'text-error-foreground' : 'text-warning-foreground'}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${isOver ? 'bg-error' : 'bg-warning'}`} aria-hidden="true" />
                            {isOver ? 'Over' : 'Near limit'}
                          </span>
                        )}
                      </div>
                    </div>
                    <Progress
                      value={Math.min(progress, 100)}
                      indicatorClassName={isOver ? 'bg-error' : isNear ? 'bg-warning' : undefined}
                    />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
          <Card className="min-w-0">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <CardTitle>Savings Goals</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => { setGoalError(''); setGoalDialogOpen(true); }}>
                <Plus className="h-4 w-4" /> Add goal
              </Button>
            </CardHeader>
            <CardContent>
              {goalsLoading ? (
                <div className="space-y-3" role="status" aria-label="Loading savings goals">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : goals.length === 0 ? (
                <p className="text-body text-muted text-center py-4">
                  {online ? 'No savings goals yet' : offlineEmptyMessage('savings goals')}
                </p>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {goals.slice(0, 3).map((g) => (
                    <GoalCard
                      key={g.id}
                      embedded
                      id={g.id}
                      name={g.name}
                      current={g.currentAmount}
                      target={g.targetAmount}
                      currency={g.currency}
                      targetDate={g.targetDate}
                      onAddAmount={addAmount}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <CardTitle>Upcoming Bills</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate('/bills')}>
                View all <ArrowRight className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              {billsLoading ? (
                <div className="space-y-3" role="status" aria-label="Loading bills">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : upcomingBills.length === 0 ? (
                <p className="text-body text-muted text-center py-4">
                  {online ? 'No upcoming unpaid bills' : offlineEmptyMessage('bills')}
                </p>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {upcomingBills.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <Bell className="h-4 w-4 shrink-0 text-muted" />
                        <div className="min-w-0">
                          <p className="truncate text-body-sm font-medium">{b.name}</p>
                          <p className="text-caption text-muted">{dayKey(b.dueDate)}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-body-sm text-mono text-foreground">
                        {formatConverted(convert(b.amount, b.currency), appCurrency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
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
              <Label htmlFor="dashboard-goal-name">Goal Name</Label>
              <Input
                id="dashboard-goal-name"
                type="text"
                value={goalForm.name}
                onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dashboard-goal-amount">Target Amount</Label>
                <Input
                  id="dashboard-goal-amount"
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
                <Label htmlFor="dashboard-goal-date">Target Date</Label>
                <Input
                  id="dashboard-goal-date"
                  type="date"
                  value={goalForm.targetDate}
                  onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
                  required
                />
              </div>
            </div>
            {goalError && <FormError>{goalError}</FormError>}
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={goalSubmitting}>
                {goalSubmitting ? 'Saving…' : 'Save Goal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};