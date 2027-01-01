import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useBillReminders } from '@/hooks/useBillReminders';
import { BillReminder } from '@/types';
import { BillReminderRow } from '@/components/lists/bill-reminder-row';
import { BillReminderForm } from '@/components/forms/bill-reminder-form';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/data-display/empty-state';
import { TableSkeleton } from '@/components/data-display/skeleton';
import { Button } from '@/components/ui/button';
import { Plus } from '@/components/ui/icon';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/overlays/confirm-dialog';
import { todayISO } from '@/utils/dateHelpers';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOnline } from '@/hooks/useOnline';

export const Bills = () => {
  const { user } = useAuth();
  const online = useOnline();
  const { currency: preferredCurrency } = useCurrency();
  const { reminders, add, update, remove, togglePaid, loading } = useBillReminders(user?.id ?? '');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BillReminder | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BillReminder | null>(null);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Bill Reminders</h1>
          <p className="text-body text-muted mt-1">Track upcoming payments and recurring bills</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true); }} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Add Bill
        </Button>
      </div>

      {loading && reminders.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <TableSkeleton rows={4} />
          </CardContent>
        </Card>
      ) : reminders.length === 0 ? (
        <EmptyState
          title="No bill reminders yet"
          description="Set up bill reminders to track upcoming payments"
          offline={!online}
          action={{ label: 'Add Bill', onClick: () => { setEditing(null); setOpen(true); } }}
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table className="table-stack">
                <TableHeader>
                  <TableRow>
                    <TableHead>Bill</TableHead>
                    <TableHead className="pr-6 text-right">Amount</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-6 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reminders.map((r) => (
                    <BillReminderRow
                      key={r.id}
                      reminder={r}
                      onEdit={(reminder) => { setEditing(reminder); setOpen(true); }}
                      onDelete={(reminder) => setPendingDelete(reminder)}
                      onTogglePaid={(id) => { void togglePaid(id).catch(() => undefined); }}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Bill' : 'Add Bill'}</DialogTitle>
          </DialogHeader>
          <BillReminderForm
            defaultValues={editing ? { name: editing.name, amount: editing.amount, dueDate: editing.dueDate, currency: editing.currency, repeatMonthly: editing.repeatMonthly } : { name: '', amount: 0, dueDate: todayISO(), currency: preferredCurrency, repeatMonthly: false }}
            onSubmit={async (data) => {
              if (editing) {
                await update(editing.id, data);
              } else {
                await add(data.name, data.amount, data.dueDate, data.currency, data.repeatMonthly);
              }
              setEditing(null);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Delete "${pendingDelete?.name ?? ''}"?`}
        description="This bill reminder will be removed permanently. This cannot be undone."
        confirmLabel="Delete bill"
        onConfirm={() => {
          if (!pendingDelete) return;
          void remove(pendingDelete.id).catch(() => undefined);
          setPendingDelete(null);
        }}
        onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
      />
    </div>
  );
};