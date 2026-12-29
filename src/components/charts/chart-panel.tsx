import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import type { Currency } from '@/types';
import { formatCurrency } from '@/utils/formatters';
import { formatDate } from '@/utils/dateHelpers';

interface ChartPanelProps {
  data: Array<{ date: string; income: number; expense: number }>;
  currency: Currency;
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

const tickStyle = chartTickStyle;

export const ChartPanel = ({ data, currency, className = 'h-64 w-full' }: ChartPanelProps) => {
  // shortcut: re-animates on every data change instead of once per session — add a session flag if re-draws feel noisy
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className={className}>
      {/* The SVG is a visual duplicate; the sr-only table below is the accessible alternative. */}
      <div aria-hidden="true" className="h-full w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tick={tickStyle} tickLine={false} axisLine={{ stroke: 'hsl(var(--border))' }} tickFormatter={(value: string) => formatDate(value)} />
            <YAxis tick={tickStyle} tickLine={false} axisLine={false} width={56} />
            <Tooltip
              formatter={(value) => formatCurrency(Number(value), currency)}
              contentStyle={chartTooltipStyle}
              labelFormatter={(label) => formatDate(String(label))}
            />
            <Area type="monotone" dataKey="income" stroke="hsl(var(--success))" strokeWidth={2} fill="hsl(var(--success))" fillOpacity={0.1} name="Income" isAnimationActive={!reduceMotion} animationDuration={900} />
            <Area type="monotone" dataKey="expense" stroke="hsl(var(--error))" strokeWidth={2} fill="hsl(var(--error))" fillOpacity={0.1} name="Expense" isAnimationActive={!reduceMotion} animationDuration={900} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <table>
          <caption>Income and expense by day</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Income</th>
              <th scope="col">Expense</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.date}>
                <th scope="row">{formatDate(row.date)}</th>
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
