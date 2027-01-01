import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import type { Currency } from '@/types';
import { formatCompactCurrency, formatCurrency } from '@/utils/formatters';
import { formatDate } from '@/utils/dateHelpers';
import { cn } from '@/lib/utils';

interface IncomeExpensePoint {
  key: string;
  income: number;
  expense: number;
}

interface IncomeExpenseChartProps {
  data: IncomeExpensePoint[];
  currency: Currency;
  caption: string;
  firstColumn: string;
  formatX: (value: string) => string;
  className?: string;
}

export const chartTickStyle = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };

export const chartTooltipStyle = {
  backgroundColor: 'hsl(var(--surface))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 8,
  color: 'hsl(var(--foreground))',
  fontSize: 12,
} as const;

export const IncomeExpenseChart = ({
  data,
  currency,
  caption,
  firstColumn,
  formatX,
  className = 'h-64 w-full',
}: IncomeExpenseChartProps) => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      <div className="flex items-center gap-4 px-5 pb-2 text-caption text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
          Income
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-error" aria-hidden="true" />
          Expense
        </span>
      </div>
      {/* The SVG is a visual duplicate; the sr-only table below is the accessible alternative. */}
      <div aria-hidden="true" className="min-h-0 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 28, bottom: 0, left: 4 }}>
            <CartesianGrid stroke="hsl(var(--border-subtle))" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="key"
              tick={chartTickStyle}
              tickLine={false}
              axisLine={{ stroke: 'hsl(var(--border-subtle))' }}
              tickMargin={8}
              minTickGap={24}
              padding={{ left: 4, right: 8 }}
              tickFormatter={formatX}
            />
            <YAxis
              tick={chartTickStyle}
              tickLine={false}
              axisLine={false}
              width={60}
              tickFormatter={(value) => formatCompactCurrency(Number(value), currency)}
            />
            <Tooltip
              formatter={(value) => formatCurrency(Number(value), currency)}
              labelFormatter={(label) => formatX(String(label))}
              contentStyle={chartTooltipStyle}
            />
            <Area type="monotone" dataKey="income" stroke="hsl(var(--success))" strokeWidth={2} fill="hsl(var(--success))" fillOpacity={0.1} name="Income" isAnimationActive={!reduceMotion} animationDuration={900} />
            <Area type="monotone" dataKey="expense" stroke="hsl(var(--error))" strokeWidth={2} fill="hsl(var(--error))" fillOpacity={0.1} name="Expense" isAnimationActive={!reduceMotion} animationDuration={900} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th scope="col">{firstColumn}</th>
              <th scope="col">Income</th>
              <th scope="col">Expense</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.key}>
                <th scope="row">{formatX(row.key)}</th>
                <td>{formatCurrency(row.income, currency)}</td>
                <td>{formatCurrency(row.expense, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface ChartPanelProps {
  data: Array<{ date: string; income: number; expense: number }>;
  currency: Currency;
  className?: string;
}

export const ChartPanel = ({ data, currency, className }: ChartPanelProps) => (
  <IncomeExpenseChart
    data={data.map((row) => ({ key: row.date, income: row.income, expense: row.expense }))}
    currency={currency}
    caption="Income and expense by day"
    firstColumn="Date"
    formatX={formatDate}
    className={className}
  />
);
