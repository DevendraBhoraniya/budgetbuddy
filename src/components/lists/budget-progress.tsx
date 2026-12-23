import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { RATES_UNAVAILABLE, formatCurrency } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { Badge } from '@/components/ui/badge';

interface BudgetProgressProps {
  category: string;
  spent: number | null;
  limit: number | null;
}

export const BudgetProgress = ({
  category,
  spent,
  limit,
}: BudgetProgressProps) => {
  const { currency: appCurrency } = useCurrency();
  const hasAmounts = spent !== null && limit !== null;
  const progress = hasAmounts && limit > 0 ? (spent / limit) * 100 : 0;
  const isOver = hasAmounts && spent > limit;
  const isNear = !isOver && progress > 80;

  return (
    <Card className={isOver ? 'border-error/30 bg-error-light/20' : isNear ? 'border-warning/30 bg-warning-light/20' : ''}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-body font-medium">{category}</span>
          <Badge variant={isOver ? 'destructive' : isNear ? 'warning' : 'default'}>
            {isOver ? 'Over Budget' : isNear ? 'Near Limit' : 'On Track'}
          </Badge>
        </div>

        <div className="flex justify-between mb-2">
          {hasAmounts ? (
            <>
              <span className="text-body text-mono text-foreground">
                {formatCurrency(spent, appCurrency)}
              </span>
              <span className="text-body text-mono text-muted">
                {formatCurrency(limit, appCurrency)}
              </span>
            </>
          ) : (
            <span className="text-body text-muted">{RATES_UNAVAILABLE}</span>
          )}
        </div>

        <Progress value={Math.min(progress, 100)} className="h-2.5" />
      </CardContent>
    </Card>
  );
};
