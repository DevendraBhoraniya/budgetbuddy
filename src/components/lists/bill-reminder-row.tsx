import { BillReminder } from '@/types';
import { formatConverted } from '@/utils/formatters';
import { cn } from '@/lib/utils';
import { useCurrency } from '@/contexts/CurrencyContext';
import { Badge } from '@/components/ui/badge';
import { TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { formatDate, parseLocalDate, todayISO } from '@/utils/dateHelpers';

interface BillReminderRowProps {
  reminder: BillReminder;
  onEdit: (r: BillReminder) => void;
  onDelete: (r: BillReminder) => void;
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
    <tr className={cn(reminder.isPaid ? 'opacity-60' : '')}>
      <TableCell data-label="Bill">
        <p className="text-body font-medium">{reminder.name}</p>
      </TableCell>
      <TableCell data-label="Amount" className="pr-6 text-right">
        <span className="text-body font-mono">{formatConverted(convertedAmount, appCurrency)}</span>
      </TableCell>
      <TableCell data-label="Due Date">
        <span className="text-body text-muted">{formatDate(reminder.dueDate)}</span>
      </TableCell>
      <TableCell data-label="Status">
        <Badge variant={reminder.isPaid ? 'success' : isOverdue ? 'destructive' : 'warning'}>
          {reminder.isPaid ? 'Paid' : isOverdue ? 'Overdue' : 'Pending'}
        </Badge>
      </TableCell>
      <TableCell data-label="Actions" className="text-right">
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => onEdit(reminder)}>Edit</Button>
          <Button variant="ghost" size="sm" onClick={() => onTogglePaid(reminder.id)}>
            {reminder.isPaid ? 'Mark unpaid' : 'Mark paid'}
          </Button>
          <span className="mx-1 h-4 w-px bg-border-subtle" aria-hidden="true" />
          <Button variant="ghost" size="sm" className="text-error-foreground hover:opacity-80" onClick={() => onDelete(reminder)}>
            Delete
          </Button>
        </div>
      </TableCell>
    </tr>
  );
};
