import { todayISO } from '@/utils/dateHelpers';
import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useTransactions } from '@/hooks/useTransactions';
import { useExport } from '@/hooks/useExport';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileSpreadsheet, FileText } from '@/components/ui/icon';
import { Toast } from '@/components/overlays/toast-provider';

export const Export = () => {
  const { user } = useAuth();
  const { currency: appCurrency } = useCurrency();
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

  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s - t.amount, 0);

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
          <p className="text-body text-muted">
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
            {totalItems > 0 && ` (Income: +${income.toFixed(2)}, Expense: -${Math.abs(expense).toFixed(2)}, Balance: ${(income + expense).toFixed(2)})`}
          </p>
          <div className="flex gap-3 flex-wrap">
            <Button onClick={() => void handleExport('csv')} disabled={exporting} className="min-w-36">
              <FileText className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export CSV'}
            </Button>
            <Button onClick={() => void handleExport('excel')} disabled={exporting} className="min-w-36">
              <FileSpreadsheet className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export Excel'}
            </Button>
            <Button onClick={() => void handleExport('pdf')} disabled={exporting} className="min-w-36 bg-teal-600 hover:bg-teal-700 text-white">
              <FileText className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export PDF'}
            </Button>
          </div>
          {totalItems === 0 && (
            <p className="text-body text-muted text-center">
              No transactions found for the selected date range.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
