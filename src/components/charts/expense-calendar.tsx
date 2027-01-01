import type { Currency } from '@/types';
import { formatCurrency } from '@/utils/formatters';
import { formatDate, parseLocalDate, todayISO, toDateKey } from '@/utils/dateHelpers';
import { cn } from '@/lib/utils';

interface ExpenseCalendarProps {
  month: string;
  expensesByDay: ReadonlyMap<string, number>;
  currency: Currency;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const ExpenseCalendar = ({ month, expensesByDay, currency }: ExpenseCalendarProps) => {
  const first = parseLocalDate(`${month}-01`);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const leadingBlanks = (first.getDay() + 6) % 7;
  const maxExpense = Math.max(0, ...expensesByDay.values());
  const today = todayISO();

  const cells = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toDateKey(new Date(first.getFullYear(), first.getMonth(), i + 1))),
  ];

  return (
    <div>
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((day) => (
          <p key={day} className="pb-1 text-center text-caption text-muted">{day}</p>
        ))}
        {cells.map((day, index) => {
          if (!day) return <div key={`blank-${index}`} />;
          const expense = expensesByDay.get(day) ?? 0;
          const intensity = expense > 0 && maxExpense > 0 ? expense / maxExpense : 0;
          const alpha = expense > 0 ? 0.14 + intensity * 0.74 : 0;
          const label = expense > 0 ? `${formatDate(day)}: ${formatCurrency(expense, currency)} spent` : `${formatDate(day)}: no spending`;
          return (
            <div
              key={day}
              role="img"
              aria-label={label}
              title={label}
              className={cn(
                'flex aspect-square max-h-12 items-center justify-center rounded-md text-caption',
                day === today && 'ring-2 ring-primary ring-inset',
                alpha > 0.55 ? 'text-accent-foreground' : 'text-foreground'
              )}
              style={{ backgroundColor: expense > 0 ? `hsl(var(--accent) / ${alpha})` : 'hsl(var(--light) / 0.35)' }}
            >
              {Number(day.slice(8, 10))}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-caption text-muted">
        <span>Less</span>
        {[0.15, 0.4, 0.65, 0.88].map((alpha) => (
          <span key={alpha} aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ backgroundColor: `hsl(var(--accent) / ${alpha})` }} />
        ))}
        <span>More spending</span>
      </div>
    </div>
  );
};
