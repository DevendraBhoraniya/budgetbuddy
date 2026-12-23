import { useAuth } from '@/hooks/useAuth';
import { useTransactions } from '@/hooks/useTransactions';
import { ChartPanel } from '@/components/charts/chart-panel';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatConverted } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { sumConverted } from '@/lib/currency';
import { addMonths, currentMonthISO } from '@/utils/dateHelpers';

export const Analytics = () => {
  const { user } = useAuth();
  const { currency: appCurrency, convert } = useCurrency();
  const currentMonth = currentMonthISO();
  const { transactions } = useTransactions(user?.id ?? '', {
    from: `${currentMonth}-01`,
    before: `${addMonths(`${currentMonth}-01`, 1)}-01`,
  });

  if (!user) return null;
  const currentMonthTxns = transactions.filter((t) => t.date.startsWith(currentMonth));
  const amountOf = (t: { amount: number; currency: string }) => convert(t.amount, t.currency);

  const byDate: Record<string, { income: number; expense: number }> = {};
  currentMonthTxns.forEach((t) => {
    if (!byDate[t.date]) byDate[t.date] = { income: 0, expense: 0 };
    byDate[t.date][t.type] += amountOf(t) ?? 0;
  });
  const lineData = Object.entries(byDate).map(([date, vals]) => ({ date, ...vals }));

  const byCategory: Record<string, (number | null)[]> = {};
  currentMonthTxns.filter((t) => t.type === 'expense').forEach((t) => {
    (byCategory[t.categoryName] ||= []).push(amountOf(t));
  });
  const pieData = Object.entries(byCategory).map(([category, amounts]) => ({
    category,
    amount: sumConverted(amounts),
  }));

  const byMethod: Record<string, (number | null)[]> = {};
  currentMonthTxns.filter((t) => t.type === 'expense').forEach((t) => {
    (byMethod[t.paymentMethod] ||= []).push(amountOf(t));
  });
  const methodData = Object.entries(byMethod).map(([method, amounts]) => ({
    method,
    amount: sumConverted(amounts),
  }));

  const totalIncome = sumConverted(currentMonthTxns.filter((t) => t.type === 'income').map(amountOf));
  const totalExpense = sumConverted(currentMonthTxns.filter((t) => t.type === 'expense').map(amountOf));
  const netFlow = totalIncome === null || totalExpense === null ? null : totalIncome - totalExpense;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Analytics</h1>
          <p className="text-body text-muted mt-1">Spending insights for {currentMonth}</p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid-stats">
        <Card>
          <CardContent className="p-5">
            <p className="text-caption text-muted uppercase tracking-wider">Total Income</p>
            <div className="text-h3 font-bold text-mono text-success-foreground mt-1">{formatConverted(totalIncome, appCurrency)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-caption text-muted uppercase tracking-wider">Total Expense</p>
            <div className="text-h3 font-bold text-mono text-error-foreground mt-1">{formatConverted(totalExpense, appCurrency)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-caption text-muted uppercase tracking-wider">Net Flow</p>
            <div className="text-h3 font-bold text-mono text-primary mt-1">
              {netFlow !== null && netFlow >= 0 ? '+' : ''}{formatConverted(netFlow, appCurrency)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-caption text-muted uppercase tracking-wider">Savings Rate</p>
            <div className="text-h3 font-bold text-mono text-info-foreground mt-1">
              {netFlow !== null && totalIncome !== null && totalIncome > 0
                ? `${((netFlow / totalIncome) * 100).toFixed(1)}%`
                : '—'}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-12">
        <div className="md:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Income vs Expense Over Time</CardTitle>
            </CardHeader>
            <CardContent className="p-0 h-[350px]">
              <ChartPanel title="" data={lineData} currency={appCurrency} />
            </CardContent>
          </Card>
        </div>
        <div className="md:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Spending by Category</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {pieData.map((item) => (
                <div key={item.category} className="flex items-baseline justify-between gap-2">
                  <span className="text-body capitalize">{item.category}</span>
                  <span className="text-body font-mono text-error-foreground">{formatConverted(item.amount, appCurrency)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle>Spending by Payment Method</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {methodData.map((item) => (
                <div key={item.method} className="flex items-baseline justify-between gap-2">
                  <span className="text-body capitalize">{item.method}</span>
                  <span className="text-body font-mono text-error-foreground">{formatConverted(item.amount, appCurrency)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
