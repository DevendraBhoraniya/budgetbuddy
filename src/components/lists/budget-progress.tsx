import { Progress } from '@/components/ui/progress';
import { RATES_UNAVAILABLE, formatCurrency } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { Badge } from '@/components/ui/badge';
import { budgetProgress } from '@/utils/budget';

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
  const { progress, isOver, isNear } = budgetProgress(spent, limit, alertThreshold);

  return (
    <div className={isOver || isNear ? `rounded-lg border p-4 ${isOver ? 'border-error/30 bg-error-light' : 'border-warning/30 bg-warning-light'}` : undefined}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-body font-medium">{category}</span>
        {(isOver || isNear) && (
          <Badge variant={isOver ? 'destructive' : 'warning'}>
            {isOver ? 'Over budget' : 'Near limit'}
          </Badge>
        )}
      </div>

      <div className="mb-2 flex flex-wrap justify-between gap-x-3 gap-y-1">
        {spent !== null && limit !== null ? (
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

      <Progress
        value={Math.min(progress, 100)}
        indicatorClassName={isOver ? 'bg-error' : isNear ? 'bg-warning' : undefined}
      />
    </div>
  );
};
