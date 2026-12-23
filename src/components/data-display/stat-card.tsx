import { ChevronUp, ChevronDown } from '@/components/ui/icon';
import { formatConverted } from '@/utils/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { useCurrency } from '@/contexts/CurrencyContext';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: number | null;
  currency: string;
  trend?: 'up' | 'down';
  icon?: React.ReactNode;
}

export const StatCard = ({ title, value, currency, trend, icon }: StatCardProps) => {
  const { currency: appCurrency, convert } = useCurrency();
  const isPercent = currency === '%';
  const convertedValue = isPercent || value === null ? value : convert(value, currency);

  const trendColor = trend === 'up' ? 'text-success-foreground' : trend === 'down' ? 'text-error-foreground' : 'text-muted';
  const trendIcon = trend === 'up' ? <ChevronUp className="h-4 w-4" /> : trend === 'down' ? <ChevronDown className="h-4 w-4" /> : null;

  return (
    <Card className="p-5 hover:shadow-md transition-shadow">
      <CardContent className="p-0">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-caption text-muted uppercase tracking-wider">{title}</p>
            <div className="flex items-baseline gap-2">
              <span className="text-h3 font-bold text-mono text-foreground">
                {isPercent
                  ? (convertedValue === null ? '—' : `${convertedValue.toFixed(1)}%`)
                  : formatConverted(convertedValue, appCurrency)}
              </span>
              {trend && (
                <span className={cn('flex items-center gap-1 font-medium', trendColor)}>
                  {trendIcon}
                </span>
              )}
            </div>
          </div>
          {icon && (
            <div className="p-2 rounded-lg bg-accent-light text-accent shrink-0">
              {icon}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
