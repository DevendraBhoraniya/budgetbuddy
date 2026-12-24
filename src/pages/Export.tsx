import { todayISO } from '@/utils/dateHelpers';
import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTransactions } from '@/hooks/useTransactions';
import { useExport } from '@/hooks/useExport';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, FileText } from '@/components/ui/icon';
import { Toast } from '@/components/overlays/toast-provider';

export const Export = () => {
  const { user } = useAuth();
  const { transactions } = useTransactions(user?.id ?? '');
  const { exportToCSV, exportToExcel } = useExport();
  const [exporting, setExporting] = useState(false);

  if (!user) return null;

  const handleExport = async (format: 'csv' | 'excel') => {
    setExporting(true);
    try {
      const filename = `budgetbuddy-transactions-${todayISO()}.${format}`;
      if (format === 'csv') await exportToCSV(transactions, filename);
      else await exportToExcel(transactions, filename);
    } catch (err) {
      Toast.error(err instanceof Error ? err.message : 'Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Export Data</h1>
          <p className="text-body text-muted mt-1">Download your transaction data</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Export Transactions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-body text-muted">
            Export {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'} as CSV or Excel
          </p>
          <div className="flex gap-3">
            <Button onClick={() => void handleExport('csv')} disabled={exporting} className="min-w-36">
              <FileText className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export CSV'}
            </Button>
            <Button onClick={() => void handleExport('excel')} disabled={exporting} className="min-w-36">
              <FileSpreadsheet className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export Excel'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};