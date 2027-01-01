import { todayISO } from '@/utils/dateHelpers';
import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useTransactions } from '@/hooks/useTransactions';
import { useExport } from '@/hooks/useExport';
import { offlineEmptyMessage } from '@/utils/sync';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileSpreadsheet, FileText } from '@/components/ui/icon';
import { Toast } from '@/components/overlays/toast-provider';
import { formatCurrency, formatPerCurrency } from '@/utils/formatters';
import { sumConverted } from '@/lib/currency';

export const Export = () => {
  const { user } = useAuth();
  const online = useOnline();
  const { currency: appCurrency, convert } = useCurrency();
  const { exportToCSV, exportToExcel, exportToPDF } = useExport();
  const [exporting, setExporting] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Default to current month
  useEffect(() => {
    if (!fromDate) setFromDate(todayISO().slice(0, 7) + '-01');
    if (!toDate) setToDate(todayISO());
  }, []);

  const { transactions, totalItems } = useTransactions(user?.id ?? '', {
    from: fromDate || undefined,
    before: toDate || undefined,
  });

  if (!user) return null;

  const handleExport = async (format: 'csv' | 'excel' | 'pdf') => {
    setExporting(true);
    try {
      const dateSuffix = (fromDate || toDate) ? `-${fromDate || 'start'}-to-${toDate || 'end'}` : '';
      const filename = `budgetbuddy-transactions${dateSuffix}-${todayISO()}.${format}`;
      const options = { from: fromDate || undefined, to: toDate || undefined, currency: appCurrency };
      if (format === 'csv') await exportToCSV(transactions, filename);
      else if (format === 'excel') await exportToExcel(transactions, filename);
      else await exportToPDF(transactions, filename, options);
    } catch (err) {
      Toast.error(err instanceof Error ? err.message : 'Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const income = sumConverted(transactions.filter((t) => t.type === 'income').map((t) => convert(t.amount, t.currency)));
  const expense = sumConverted(transactions.filter((t) => t.type === 'expense').map((t) => convert(t.amount, t.currency)));
  const summary = income !== null && expense !== null
    ? `Income: +${formatCurrency(income, appCurrency)}, Expense: -${formatCurrency(Math.abs(expense), appCurrency)}, Balance: ${formatCurrency(income - expense, appCurrency)}` 
    : `Income: ${formatPerCurrency(transactions, (t) => t.income, appCurrency)}, Expense: ${formatPerCurrency(transactions, (t) => t.expense, appCurrency)}, Balance: ${formatPerCurrency(transactions, (t) => t.income - t.expense, appCurrency)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Export Data</h1>
          <p className="text-body text-muted mt-1">Download your transaction data as CSV, Excel, or PDF</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Date Range</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="max-w-prose text-body text-muted">
            Select the period to export. Leave both empty to export all transactions.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="from-date">From</Label>
              <Input
                id="from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="to-date">To</Label>
              <Input
                id="to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export Transactions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-body text-muted">
            Export {totalItems} {totalItems === 1 ? 'transaction' : 'transactions'}
            {totalItems > 0 && ` (${summary})`}
          </p>
          <div className="flex flex-col flex-wrap gap-3 sm:flex-row">
            <Button onClick={() => void handleExport('csv')} disabled={exporting} className="w-full sm:w-auto sm:min-w-36">
              <FileText className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export CSV'}
            </Button>
            <Button onClick={() => void handleExport('excel')} disabled={exporting} className="w-full sm:w-auto sm:min-w-36">
              <FileSpreadsheet className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export Excel'}
            </Button>
            <Button onClick={() => void handleExport('pdf')} disabled={exporting} className="w-full sm:w-auto sm:min-w-36" variant="secondary">
              <FileText className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export PDF'}
            </Button>
          </div>
          {totalItems === 0 && (
            <p className="text-body text-muted text-center">
              {online ? 'No transactions found for the selected date range — widen the range above, or leave both dates empty to export everything.' : offlineEmptyMessage('transactions')}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
