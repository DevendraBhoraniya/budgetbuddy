import { useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { useTransactions } from '@/hooks/useTransactions';
import { offlineEmptyMessage } from '@/utils/sync';
import { StatusBanner } from '@/components/data-display/status-banner';
import { ChartPanel } from '@/components/charts/chart-panel';
import { MonthlyChart } from '@/components/charts/monthly-chart';
import { ExpenseCalendar } from '@/components/charts/expense-calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChangeCaption } from '@/components/data-display/change-caption';
import { Skeleton } from '@/components/data-display/skeleton';
import { ChevronLeft, ChevronRight } from '@/components/ui/icon';
import { formatConverted } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { sumConverted } from '@/lib/currency';
import { addMonths, currentMonthISO, formatMonth, monthKeyOffset } from '@/utils/dateHelpers';
import type { Transaction } from '@/types';

const MONTHS_IN_RANGE = 6;

export const Analytics = () => {
  const { user } = useAuth();
  const online = useOnline();
  const { currency: appCurrency, convert } = useCurrency();
  const currentMonth = currentMonthISO();
  const previousMonth = monthKeyOffset(currentMonth, -1);
  const rangeStart = monthKeyOffset(currentMonth, -(MONTHS_IN_RANGE - 1));

  const { transactions, loading } = useTransactions(user?.id ?? '', {
    from: `${rangeStart}-01`,
    before: `${addMonths(`${currentMonth}-01`, 1)}-01`,
  });
  const [calendarMonth, setCalendarMonth] = useState(currentMonth);

  const converted = useMemo(
    () => transactions.map((t) => ({ t, amount: convert(t.amount, t.currency), day: t.date.slice(0, 10), month: t.date.slice(0, 7) })),
    [transactions, convert]
  );

  const totalsFor = (month: string) => {
    const inMonth = converted.filter((x) => x.month === month);
    const sumOf = (type: Transaction['type']) => sumConverted(inMonth.filter((x) => x.t.type === type).map((x) => x.amount));
    const income = sumOf('income');
    const expense = sumOf('expense');
    const net = income === null || expense === null ? null : income - expense;
    return { income, expense, net, savingsRate: net !== null && income !== null && income > 0 ? (net / income) * 100 : null };
  };

  const current = totalsFor(currentMonth);
  const previous = totalsFor(previousMonth);

  const lineData = useMemo(() => {
    const byDate: Record<string, { income: number; expense: number }> = {};
    converted
      .filter((x) => x.month === currentMonth)
      .forEach((x) => {
        (byDate[x.day] ||= { income: 0, expense: 0 });
        byDate[x.day][x.t.type] += x.amount ?? 0;
      });
    return Object.entries(byDate)
      .map(([date, vals]) => ({ date, ...vals }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [converted, currentMonth]);

  const monthlyData = useMemo(
    () =>
      Array.from({ length: MONTHS_IN_RANGE }, (_, i) => {
        const month = monthKeyOffset(rangeStart, i);
        const inMonth = converted.filter((x) => x.month === month);
        const monthSum = (type: Transaction['type']) =>
          inMonth.filter((x) => x.t.type === type).reduce((acc, x) => acc + (x.amount ?? 0), 0);
        return { month, income: monthSum('income'), expense: monthSum('expense') };
      }),
    [converted, rangeStart]
  );

  const expensesByDay = useMemo(() => {
    const map = new Map<string, number>();
    converted
      .filter((x) => x.t.type === 'expense' && x.amount !== null)
      .forEach((x) => map.set(x.day, (map.get(x.day) ?? 0) + (x.amount as number)));
    return map;
  }, [converted]);

  const ranked = (key: (t: Transaction) => string) => {
    const byCategory: Record<string, (number | null)[]> = {};
    converted
      .filter((x) => x.t.type === 'expense')
      .forEach((x) => {
        (byCategory[key(x.t)] ||= []).push(x.amount);
      });
    return Object.entries(byCategory)
      .map(([name, amounts]) => ({ name, amount: sumConverted(amounts) }))
      .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  };

  const byCategoryData = ranked((t) => t.categoryName);
  const byMethodData = ranked((t) => t.paymentMethod);
  const expenseTotal = byCategoryData.reduce((acc, item) => acc + (item.amount ?? 0), 0);

  if (!user) return null;

  const savingsDiff =
    current.savingsRate !== null && previous.savingsRate !== null ? current.savingsRate - previous.savingsRate : null;

  const stats = [
    { label: 'Total income', value: current.income, prev: previous.income, goodWhenDown: false, valueClass: 'text-success-foreground', signed: false },
    { label: 'Total expense', value: current.expense, prev: previous.expense, goodWhenDown: true, valueClass: 'text-error-foreground', signed: false },
    { label: 'Net flow', value: current.net, prev: previous.net, goodWhenDown: false, valueClass: 'text-foreground', signed: true },
  ];

  const shareList = (items: typeof byCategoryData) => (
    <div className="space-y-4">
      {items.length === 0 && (
        <p className="text-body text-muted">
          {online ? 'No expenses this month' : offlineEmptyMessage('expenses')}
        </p>
      )}
      {items.map((item) => (
        <div key={item.name}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-body capitalize">{item.name}</span>
            <span className="text-body font-mono text-error-foreground">{formatConverted(item.amount, appCurrency)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-light">
            <div
              className="h-full origin-left rounded-full bg-accent transition-transform duration-300"
              style={{ transform: `scaleX(${expenseTotal > 0 && item.amount !== null ? item.amount / expenseTotal : 0})` }}
            />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-h1 text-foreground">Analytics</h1>
        <p className="text-body text-muted mt-1">{formatMonth(currentMonth)}</p>
      </div>

      {!online && (
        <StatusBanner variant="warning">Device is offline. Showing data saved on this device.</StatusBanner>
      )}

      <div className="grid-stats">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <p className="text-caption text-muted">{stat.label}</p>
              {loading ? (
                <Skeleton className="mt-2 h-7 w-28" />
              ) : (
                <div className={`mt-1 text-h3 text-mono ${stat.valueClass}`}>
                  {stat.signed && stat.value !== null && stat.value >= 0 ? '+' : ''}
                  {formatConverted(stat.value, appCurrency)}
                </div>
              )}
              <ChangeCaption value={stat.value} previous={stat.prev} previousLabel={formatMonth(previousMonth)} goodWhenDown={stat.goodWhenDown} />
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardContent className="p-5">
            <p className="text-caption text-muted">Savings rate</p>
            {loading ? (
              <Skeleton className="mt-2 h-7 w-20" />
            ) : (
              <div className="mt-1 text-h3 text-mono text-info-foreground">
                {current.savingsRate !== null ? `${current.savingsRate.toFixed(1)}%` : '—'}
              </div>
            )}
            <p className={`mt-1 text-caption ${savingsDiff === null || savingsDiff === 0 ? 'text-muted' : savingsDiff > 0 ? 'text-success-foreground' : 'text-error-foreground'}`}>
              {savingsDiff === null ? `No comparison for ${formatMonth(previousMonth)}` : `${savingsDiff > 0 ? '+' : ''}${savingsDiff.toFixed(1)} pts vs ${formatMonth(previousMonth)}`}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader>
            <CardTitle>Income vs expense over time</CardTitle>
          </CardHeader>
          <CardContent className="p-0 pt-2">
            {loading ? <div className="h-72 p-5"><Skeleton className="h-full w-full" /></div> : <ChartPanel data={lineData} currency={appCurrency} className="h-72 w-full" />}
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-5">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle>{formatMonth(calendarMonth)}</CardTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous month"
                disabled={calendarMonth <= rangeStart}
                onClick={() => setCalendarMonth((m) => monthKeyOffset(m, -1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next month"
                disabled={calendarMonth >= currentMonth}
                onClick={() => setCalendarMonth((m) => monthKeyOffset(m, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <ExpenseCalendar month={calendarMonth} expensesByDay={expensesByDay} currency={appCurrency} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader>
            <CardTitle>Last 6 months</CardTitle>
          </CardHeader>
          <CardContent className="p-0 pt-2">
            {loading ? <div className="h-56 p-5"><Skeleton className="h-full w-full" /></div> : <MonthlyChart data={monthlyData} currency={appCurrency} />}
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-5">
          <CardHeader>
            <CardTitle>Spending by category</CardTitle>
          </CardHeader>
          <CardContent>{shareList(byCategoryData)}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Spending by payment method</CardTitle>
        </CardHeader>
        <CardContent>{shareList(byMethodData)}</CardContent>
      </Card>
    </div>
  );
};
