import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useBackup } from '@/hooks/useBackup';
import { Download } from '@/components/ui/icon';
import { useCurrency } from '@/contexts/CurrencyContext';
import { StatusBanner } from '@/components/data-display/status-banner';

export const Backup = () => {
  const { user } = useAuth();
  const { currency: preferredCurrency } = useCurrency();
  const { exportBackup, importBackup, exporting, importing, message, isError } = useBackup(user?.id ?? '', preferredCurrency);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  if (!user) return null;

  const confirmImport = async () => {
    if (!pendingFile) return;
    await importBackup(pendingFile);
    setPendingFile(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Backup &amp; Restore</h1>
          <p className="text-body text-muted mt-1">Export or import your complete financial data</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Export Backup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-body text-muted">
            Download a JSON backup of all your data (transactions, categories, budgets, savings goals, bill reminders).
          </p>
          <Button onClick={() => void exportBackup()} disabled={exporting || importing} className="min-w-40">
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting…' : 'Export Backup'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import Backup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-body text-muted">
            Upload a previously exported JSON backup file. This will replace all current data.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Input
              type="file"
              aria-label="Backup file to import"
              className="min-w-0 flex-1"
              accept=".json,application/json"
              disabled={importing || exporting}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setPendingFile(file);
                e.target.value = '';
              }}
            />
            {importing && <span className="text-body-sm text-muted">Importing…</span>}
          </div>
        </CardContent>
      </Card>

      <Dialog open={pendingFile !== null} onOpenChange={(open) => { if (!open && !importing) setPendingFile(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Replace all your current data?</DialogTitle>
            <DialogDescription>
              Importing a backup replaces all of your current transactions, categories, budgets, savings goals and bill
              reminders. A backup of your current data is downloaded first, so you can restore it if needed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setPendingFile(null)} disabled={importing}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void confirmImport()} disabled={importing}>
              {importing ? 'Importing…' : 'Replace my data'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {message && <StatusBanner variant={isError ? 'error' : 'success'}>{message}</StatusBanner>}
    </div>
  );
};