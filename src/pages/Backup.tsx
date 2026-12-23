import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useBackup } from '@/hooks/useBackup';
import { Download, Upload } from '@/components/ui/icon';

export const Backup = () => {
  const { user } = useAuth();
  const { exportBackup, importBackup, exporting, importing, message, isError } = useBackup(user?.id ?? '', user?.currency ?? 'INR');
  if (!user) return null;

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
          <Button onClick={() => void exportBackup()} disabled={exporting || importing}>
            <Download className="h-4 w-4 mr-2" />
            {exporting ? 'Exporting...' : 'Export Backup'}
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
          <div className="flex gap-3">
            <Input
              type="file"
              accept=".json,application/json"
              disabled={importing || exporting}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) await importBackup(file);
                e.target.value = '';
              }}
            />
            {importing && <span className="text-sm text-muted">Importing...</span>}
          </div>
        </CardContent>
      </Card>

      {message && (
        <div
          className={isError
            ? 'p-3 rounded-lg bg-error-light border border-error/20 text-error-foreground text-sm'
            : 'p-3 rounded-lg bg-success-light border border-success/20 text-success-foreground text-sm'}
          role={isError ? 'alert' : 'status'}
        >
          {message}
        </div>
      )}
    </div>
  );
};