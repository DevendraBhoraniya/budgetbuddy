import { BillReminder } from '@/types';
import { formatConverted } from '@/utils/formatters';
import { cn } from '@/lib/utils';
import { useCurrency } from '@/contexts/CurrencyContext';
import { Badge } from '@/components/ui/badge';
import { TableCell } from '@/components/ui/table';
import { Bell } from '@/components/ui/icon';
import { parseLocalDate, todayISO } from '@/utils/dateHelpers';

interface BillReminderRowProps {
  reminder: BillReminder;
  onEdit: (r: BillReminder) => void;
  onDelete: (id: string) => void;
  onTogglePaid: (id: string) => void;
}

export const BillReminderRow = ({
  reminder,
  onEdit,
  onDelete,
  onTogglePaid,
}: BillReminderRowProps) => {
  const { currency: appCurrency, convert } = useCurrency();
  const convertedAmount = convert(reminder.amount, reminder.currency);
  const isOverdue = !reminder.isPaid && parseLocalDate(reminder.dueDate.slice(0, 10)) < parseLocalDate(todayISO());

  return (
    <tr className={cn('border-b border-border hover:bg-muted/50 transition-colors', reminder.isPaid ? 'opacity-60' : '')}>
      <TableCell>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-accent-light text-accent">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <p className="text-body font-medium">{reminder.name}</p>
            <p className="text-caption text-muted">{reminder.dueDate}</p>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-right">
        <span className="text-body font-mono font-semibold">{formatConverted(convertedAmount, appCurrency)}</span>
      </TableCell>
      <TableCell>
        <Badge variant={reminder.isPaid ? 'success' : isOverdue ? 'destructive' : 'warning'}>
          {reminder.isPaid ? 'Paid' : isOverdue ? 'Overdue' : 'Pending'}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => onEdit(reminder)}
            className="text-caption font-medium text-primary hover:underline"
          >
            Edit
          </button>
          <button
            onClick={() => onTogglePaid(reminder.id)}
            className="text-caption font-medium text-primary hover:underline"
          >
            {reminder.isPaid ? 'Mark Unpaid' : 'Mark Paid'}
          </button>
          <button
            onClick={() => onDelete(reminder.id)}
            className="text-caption font-medium text-error hover:underline"
          >
            Delete
          </button>
        </div>
      </TableCell>
    </tr>
  );
};
