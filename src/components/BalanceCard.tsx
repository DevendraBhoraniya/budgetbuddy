import { formatConverted } from '../utils/formatters';
import { Wallet, TrendingUp, TrendingDown } from '@/components/ui/icon';
import { useCurrency } from '../contexts/CurrencyContext';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

type BalanceCardProps = { balance: number | null; income: number | null; expense: number | null };

export const BalanceCard = ({ balance, income, expense }: BalanceCardProps) => {
  const { currency: appCurrency } = useCurrency();
  const hasFlow = income !== null && expense !== null;
  const netFlow = hasFlow ? income - expense : null;
  const savingsRate = hasFlow && income > 0 ? ((income - expense) / income) * 100 : 0;
  const savingsStatus = savingsRate >= 20 ? 'Healthy' : savingsRate >= 10 ? 'Building' : 'Low';

  return (
    <Card className="bg-gradient-to-br from-card to-muted border-primary/20 shadow-lg">
      <CardContent className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-primary-light text-primary">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-caption text-muted uppercase tracking-wider">Total Balance</p>
            <p className="text-h3 font-bold text-foreground text-mono">{formatConverted(balance, appCurrency)}</p>
          </div>
          <Badge variant={savingsRate >= 20 ? 'success' : savingsRate >= 10 ? 'warning' : 'default'}>
            {hasFlow ? `${savingsStatus} · ${savingsRate.toFixed(1)}%` : 'No data'}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-success-light border border-success/20">
            <div className="flex items-center gap-1.5 text-success-foreground mb-1">
              <TrendingUp className="h-4 w-4" />
              <span className="text-caption font-medium">Income</span>
            </div>
            <div className="text-xl font-bold text-mono text-success-foreground break-words">{formatConverted(income, appCurrency)}</div>
          </div>
          <div className="p-4 rounded-xl bg-error-light border border-error/20">
            <div className="flex items-center gap-1.5 text-error-foreground mb-1">
              <TrendingDown className="h-4 w-4" />
              <span className="text-caption font-medium">Expense</span>
            </div>
            <div className="text-xl font-bold text-mono text-error-foreground break-words">{formatConverted(expense, appCurrency)}</div>
          </div>
          <div className="p-4 rounded-xl bg-accent-light border border-accent/20">
            <div className="flex items-center gap-1.5 text-accent mb-1">
              <span className="text-caption font-medium">Net Flow</span>
            </div>
            <div className="text-xl font-bold text-mono text-accent break-words">
              {netFlow !== null && netFlow >= 0 ? '+' : ''}{formatConverted(netFlow, appCurrency)}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
