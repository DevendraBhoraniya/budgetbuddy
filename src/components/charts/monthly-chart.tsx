import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Currency } from '@/types';
import { formatCurrency } from '@/utils/formatters';
import { formatMonthShort } from '@/utils/dateHelpers';
import { chartTickStyle, chartTooltipStyle } from './chart-panel';

interface MonthlyChartProps {
  data: Array<{ month: string; income: number; expense: number }>;
  currency: Currency;
}

export const MonthlyChart = ({ data, currency }: MonthlyChartProps) => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className="h-56 w-full">
      {/* The SVG is a visual duplicate; the sr-only table below is the accessible alternative. */}
      <div aria-hidden="true" className="h-full w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tick={chartTickStyle} tickLine={false} axisLine={{ stroke: 'hsl(var(--border))' }} tickFormatter={(value: string) => formatMonthShort(value)} />
            <YAxis tick={chartTickStyle} tickLine={false} axisLine={false} width={56} />
            <Tooltip formatter={(value) => formatCurrency(Number(value), currency)} contentStyle={chartTooltipStyle} />
            <Area type="monotone" dataKey="income" stroke="hsl(var(--success))" strokeWidth={2} fill="hsl(var(--success))" fillOpacity={0.1} name="Income" isAnimationActive={!reduceMotion} animationDuration={900} />
            <Area type="monotone" dataKey="expense" stroke="hsl(var(--error))" strokeWidth={2} fill="hsl(var(--error))" fillOpacity={0.1} name="Expense" isAnimationActive={!reduceMotion} animationDuration={900} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <table>
          <caption>Income and expense by month</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Income</th>
              <th scope="col">Expense</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.month}>
                <th scope="row">{formatMonthShort(row.month)}</th>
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
