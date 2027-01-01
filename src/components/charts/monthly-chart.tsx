import type { Currency } from '@/types';
import { formatMonthShort } from '@/utils/dateHelpers';
import { IncomeExpenseChart } from './chart-panel';

interface MonthlyChartProps {
  data: Array<{ month: string; income: number; expense: number }>;
  currency: Currency;
}

export const MonthlyChart = ({ data, currency }: MonthlyChartProps) => (
  <IncomeExpenseChart
    data={data.map((row) => ({ key: row.month, income: row.income, expense: row.expense }))}
    currency={currency}
    caption="Income and expense by month"
    firstColumn="Month"
    formatX={formatMonthShort}
    className="h-56 w-full"
  />
);
