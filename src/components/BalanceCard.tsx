import { formatConverted } from '../utils/formatters';
import { useCurrency } from '../contexts/CurrencyContext';
import { useTweenNumber } from '@/hooks/useTweenNumber';
import { Card, CardContent } from '@/components/ui/card';

type BalanceCardProps = { balance: number | null; income: number | null; expense: number | null };

export const BalanceCard = ({ balance, income, expense }: BalanceCardProps) => {
  const { currency: appCurrency } = useCurrency();
  const hasFlow = income !== null && expense !== null;
  const netFlow = hasFlow ? income - expense : null;
  const savingsRate = hasFlow && income > 0 ? ((income - expense) / income) * 100 : 0;
  const savingsStatus = savingsRate >= 20 ? 'Healthy' : savingsRate >= 10 ? 'Building' : 'Low';

  // Figures tween instead of snapping on load/refresh (§9); reduced-motion jumps instantly inside the hook.
  const tweenedBalance = useTweenNumber(balance, 300);
  const tweenedIncome = useTweenNumber(income, 300);
  const tweenedExpense = useTweenNumber(expense, 300);
  const tweenedNetFlow = useTweenNumber(netFlow, 300);

  const tiles = [
    { label: 'Income', value: tweenedIncome, className: 'text-success-foreground' },
    { label: 'Expense', value: tweenedExpense, className: 'text-error-foreground' },
    { label: 'Net flow', value: tweenedNetFlow, className: 'text-foreground', signed: true },
  ];

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-caption text-muted">Total balance</p>
            <p className="mt-1 text-h2 text-foreground text-mono">{formatConverted(tweenedBalance, appCurrency)}</p>
          </div>
          <p className="text-caption text-muted">
            {hasFlow && income !== null && income > 0
              ? `${savingsStatus} · ${savingsRate.toFixed(1)}% of income kept`
              : expense !== null && expense > 0
                ? 'No income recorded yet'
                : 'No income or expense recorded yet'}
          </p>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-border-subtle pt-6 sm:grid-cols-3">
          {tiles.map((tile) => (
            <div key={tile.label}>
              <dt className="text-caption text-muted">{tile.label}</dt>
              <dd className={`mt-1 text-h3 text-mono ${tile.className}`}>
                {tile.signed && tile.value !== null && tile.value >= 0 ? '+' : ''}
                {formatConverted(tile.value, appCurrency)}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
};
