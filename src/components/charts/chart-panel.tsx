import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

interface ChartPanelProps {
  title: string;
  data: Array<{ date: string; income: number; expense: number }>;
  currency: string;
}

export const ChartPanel = ({ data, currency }: ChartPanelProps) => {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency as any,
    }).format(val);
  };

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" />
          <YAxis label={{ value: 'Amount', angle: -90, position: 'insideLeft' }} />
          <Tooltip formatter={(value) => formatCurrency(Number(value))} />
          <Line type="monotone" dataKey="income" stroke="#0ecb81" strokeWidth={2} dot={false} name="Income" />
          <Line type="monotone" dataKey="expense" stroke="#f6465d" strokeWidth={2} dot={false} name="Expense" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
