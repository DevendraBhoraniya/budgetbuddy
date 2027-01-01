import { Transaction } from '@/types';
import { RATES_UNAVAILABLE, formatCurrency } from '@/utils/formatters';
import { formatDate } from '@/utils/dateHelpers';
import { useCurrency } from '@/contexts/CurrencyContext';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface TransactionTableProps {
  transactions: Transaction[];
  onEdit?: (t: Transaction) => void;
  onDelete?: (id: string) => void;
}

export const TransactionTable = ({
  transactions,
  onEdit,
  onDelete,
}: TransactionTableProps) => {
  const { currency: appCurrency, convert } = useCurrency();

  return (
    <div className="overflow-x-auto">
      <Table className="table-stack">
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Type</TableHead>
            <TableHead className="pr-6 text-right">Amount</TableHead>
            <TableHead>Note</TableHead>
            <TableHead className="pr-6 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((t, index) => {
            const amount = convert(t.amount, t.currency);
            // First six rows stagger in at 40ms once per mount (§9); the rest arrive settled.
            return (
              <TableRow
                key={t.id}
                className={index < 6 ? 'animate-list-in' : undefined}
                style={index < 6 ? { animationDelay: `${Math.min(index, 5) * 40}ms` } : undefined}
              >
                <TableCell data-label="Date">{formatDate(t.date)}</TableCell>
                <TableCell data-label="Category">
                  <span className="font-medium capitalize">{t.categoryName}</span>
                </TableCell>
                <TableCell data-label="Type">
                  <Badge variant={t.type === 'income' ? 'success' : 'destructive'}>
                    {t.type === 'income' ? 'Income' : 'Expense'}
                  </Badge>
                </TableCell>
                <TableCell data-label="Amount" className="pr-6 text-right">
                  <span className={`font-mono ${t.type === 'income' ? 'text-success-foreground' : 'text-error-foreground'}`}>
                    {amount === null
                      ? RATES_UNAVAILABLE
                      : `${t.type === 'income' ? '+' : '-'}${formatCurrency(amount, appCurrency)}`}
                  </span>
                </TableCell>
                <TableCell data-label="Note" className="text-muted">{t.note || '—'}</TableCell>
                <TableCell data-label="Actions" className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    {onEdit && (
                      <Button variant="ghost" size="sm" onClick={() => onEdit(t)}>Edit</Button>
                    )}
                    {onDelete && (
                      <>
                        <span className="mx-1 h-4 w-px bg-border-subtle" aria-hidden="true" />
                        <Button variant="ghost" size="sm" className="text-error-foreground hover:opacity-80" onClick={() => onDelete(t.id)}>
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          {transactions.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted">
                No transactions found
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
};
