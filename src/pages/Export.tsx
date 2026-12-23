import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTransactions } from '@/hooks/useTransactions';
import { useExport } from '@/hooks/useExport';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, FileText } from '@/components/ui/icon';

export const Export = () => {
  const { user } = useAuth();
  const { transactions } = useTransactions(user?.id ?? '');
  const { exportToCSV, exportToExcel } = useExport();
  const [exporting, setExporting] = useState(false);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Export Data</h1>
          <p className="text-body text-muted mt-1">Download your transaction data in various formats.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Export Transactions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-body text-muted">
            Export {transactions.length} transaction(s) to CSV or Excel format.
          </p>
          <div className="flex gap-3">
            <Button
              onClick={() => {
                setExporting(true);
                exportToCSV(transactions, `budgetbuddy-transactions-${new Date().toISOString().split('T')[0]}.csv`);
                setExporting(false);
              }}
              disabled={exporting}
            >
              <FileText className="h-4 w-4 mr-2" />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </Button>
            <Button
              onClick={() => {
                setExporting(true);
                exportToExcel(transactions, `budgetbuddy-transactions-${new Date().toISOString().split('T')[0]}.xlsx`);
                setExporting(false);
              }}
              disabled={exporting}
            >
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              {exporting ? 'Exporting...' : 'Export Excel'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};