
import { Progress } from '@/components/ui/progress';
import { RATES_UNAVAILABLE, formatCurrency } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { Badge } from '@/components/ui/badge';

interface BudgetProgressProps {
  category: string;
  spent: number | null;
  limit: number | null;
  alertThreshold?: number;
}

export const BudgetProgress = ({
  category,
  spent,
  limit,
  alertThreshold = 0.8,
}: BudgetProgressProps) => {
  const { currency: appCurrency } = useCurrency();
  const hasAmounts = spent !== null && limit !== null;
  const progress = hasAmounts && limit > 0 ? (spent / limit) * 100 : 0;
  const isOver = hasAmounts && spent > limit;
  const isNear = !isOver && progress > alertThreshold * 100;

  return (
    <div className={isOver || isNear ? `rounded-lg border p-4 ${isOver ? 'border-error/30 bg-error-light' : 'border-warning/30 bg-warning-light'}` : undefined}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-body font-medium">{category}</span>
          {(isOver || isNear) && (
            <Badge variant={isOver ? 'destructive' : 'warning'}>
              {isOver ? 'Over budget' : 'Near limit'}
            </Badge>
          )}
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

        <Progress value={Math.min(progress, 100)} />
    </div>
  );
};
