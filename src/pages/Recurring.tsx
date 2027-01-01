import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useRecurring } from '@/hooks/useRecurring';
import { useCategories } from '@/hooks/useCategories';
import { useOnline } from '@/hooks/useOnline';
import { offlineEmptyMessage } from '@/utils/sync';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Plus } from '@/components/ui/icon';
import { addMonths, formatDate, todayISO } from '@/utils/dateHelpers';
import { CURRENCIES, PAYMENT_METHODS } from '@/constants';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { Currency, PaymentMethod } from '@/types';
import { formatConverted } from '@/utils/formatters';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { StatusBanner } from '@/components/data-display/status-banner';
import { FormError } from '@/components/forms/form-error';
import { ConfirmDialog } from '@/components/overlays/confirm-dialog';
import { Skeleton } from '@/components/data-display/skeleton';

const RECURRENCE_PATTERNS: { value: 'daily' | 'weekly' | 'monthly' | 'yearly'; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export const Recurring = () => {
  const { user } = useAuth();
  const online = useOnline();
  const { currency: appCurrency, convert } = useCurrency();
  const { templates, instances, generate, add, remove, loading } = useRecurring(user?.id ?? '');
  const { categories } = useCategories(user?.id ?? '');

  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(appCurrency);
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());
  const [recurrencePattern, setRecurrencePattern] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{ id: string; label: string } | null>(null);

  const typeCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (categories.some((c) => c.id === categoryId && c.type === type)) return;
    const fallback = categories.find((c) => c.type === type)?.id ?? '';
    if (fallback !== categoryId) setCategoryId(fallback);
  }, [categories, type, categoryId]);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const category = categories.find((c) => c.id === categoryId && c.type === type);
    if (!category) {
      setSubmitError('Please create a category for this transaction type first.');
      return;
    }
    setSubmitting(true);
    try {
      // Default end date to 1 year from start date if not specified
      const effectiveEndDate = recurrenceEndDate || addMonths(date, 12);
      await add({
        type,
        amount: parseFloat(amount),
        currency,
        categoryId: category.id,
        categoryName: category.name,
        paymentMethod,
        note,
        date,
        recurrencePattern,
        recurrenceEndDate: effectiveEndDate,
      });
      setOpen(false);
      setType('expense');
      setAmount('');
      setCurrency(appCurrency);
      setCategoryId('');
      setPaymentMethod('cash');
      setNote('');
      setDate(todayISO());
      setRecurrencePattern('monthly');
      setRecurrenceEndDate('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save recurring transaction. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerate = async () => {
    setActionError('');
    try {
      await generate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to generate recurring instances.');
    }
  };

  const handleDelete = (id: string, label: string) => {
    setActionError('');
    setPendingDelete({ id, label });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Recurring Transactions</h1>
          <p className="text-body text-muted mt-1">Manage recurring income and expense templates</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => void handleGenerate()} disabled={loading} className="w-full sm:w-auto sm:min-w-44">
            {loading ? 'Generating…' : 'Generate Instances'}
          </Button>
          <Button onClick={() => setOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" /> Add Recurring
          </Button>
        </div>
      </div>

      {actionError && <StatusBanner variant="error">{actionError}</StatusBanner>}

      <Card>
        <CardHeader>
          <CardTitle>Recurring Templates</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="table-stack">
              <TableHeader>
                <TableRow>
                  <TableHead>Pattern</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="pr-6 text-right">Amount</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead className="pr-6 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell data-label="Pattern"><span className="capitalize">{t.recurrencePattern}</span></TableCell>
                    <TableCell data-label="Type">
                      <Badge variant={t.type === 'income' ? 'success' : 'destructive'}>{t.type}</Badge>
                    </TableCell>
                    <TableCell data-label="Amount" className="pr-6 text-right font-mono">{formatConverted(convert(t.amount, t.currency), appCurrency)}</TableCell>
                    <TableCell data-label="Category" className="capitalize">{t.categoryName}</TableCell>
                    <TableCell data-label="Start Date" className="text-muted">{formatDate(t.date)}</TableCell>
                    <TableCell data-label="End Date" className="text-muted">{t.recurrenceEndDate ? formatDate(t.recurrenceEndDate) : '—'}</TableCell>
                    <TableCell data-label="Actions" className="text-right">
                      <Button variant="ghost" size="sm" className="text-error-foreground hover:opacity-80" onClick={() => handleDelete(t.id, `${t.recurrencePattern} ${t.type} · ${formatConverted(convert(t.amount, t.currency), appCurrency)}`)}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
                {loading && templates.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                )}
                {!loading && templates.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center">
                      {online ? (
                        <div className="flex flex-col items-center gap-3">
                          <p className="text-body text-muted">No recurring templates yet — add your first monthly bill or salary to track it automatically.</p>
                          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
                            <Plus className="h-4 w-4" /> Add your first template
                          </Button>
                        </div>
                      ) : (
                        <p className="text-body text-muted">{offlineEmptyMessage('recurring templates')}</p>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Generated Instances</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="table-stack">
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="pr-6 text-right">Amount</TableHead>
                  <TableHead>Category</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {instances.filter((t) => t.parentTransactionId).map((t) => (
                  <TableRow key={t.id}>
                    <TableCell data-label="Date" className="text-muted">{formatDate(t.date)}</TableCell>
                    <TableCell data-label="Type">
                      <Badge variant={t.type === 'income' ? 'success' : 'destructive'}>{t.type}</Badge>
                    </TableCell>
                    <TableCell data-label="Amount" className="pr-6 text-right font-mono">{formatConverted(convert(t.amount, t.currency), appCurrency)}</TableCell>
                    <TableCell data-label="Category" className="capitalize">{t.categoryName}</TableCell>
                  </TableRow>
                ))}
                {!loading && instances.filter((t) => t.parentTransactionId).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted">
                      {online ? 'No instances generated yet — they appear once a template is due, or press Generate Instances.' : offlineEmptyMessage('instances')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Recurring Transaction</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rec-type">Type</Label>
                <Select
                  value={type}
                  onValueChange={(v: string) => {
                    const next = v as 'income' | 'expense';
                    setType(next);
                    setCategoryId(categories.find((c) => c.type === next)?.id ?? '');
                  }}
                >
                  <SelectTrigger id="rec-type" className="w-full">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Income</SelectItem>
                    <SelectItem value="expense">Expense</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-amount">Amount</Label>
                <Input id="rec-amount" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required className="font-mono tabular-nums" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rec-currency">Currency</Label>
                <Select value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
                  <SelectTrigger id="rec-currency" className="w-full">
                    <SelectValue placeholder="Currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.value} {c.symbol}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-category">Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger id="rec-category" className="w-full">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    {typeCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rec-payment-method">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}>
                  <SelectTrigger id="rec-payment-method" className="w-full">
                    <SelectValue placeholder="Payment Method" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-start-date">Start Date</Label>
                <Input id="rec-start-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rec-pattern">Recurrence</Label>
                <Select value={recurrencePattern} onValueChange={(v: string) => setRecurrencePattern(v as 'daily' | 'weekly' | 'monthly' | 'yearly')}>
                  <SelectTrigger id="rec-pattern" className="w-full">
                    <SelectValue placeholder="Pattern" />
                  </SelectTrigger>
                  <SelectContent>
                    {RECURRENCE_PATTERNS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-end-date">End Date (optional)</Label>
                <Input id="rec-end-date" type="date" value={recurrenceEndDate} onChange={(e) => setRecurrenceEndDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-note">Note</Label>
              <Input id="rec-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            {submitError && <FormError>{submitError}</FormError>}
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? 'Saving…' : 'Add Recurring'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this recurring template?"
        description={pendingDelete ? `"${pendingDelete.label}" will stop generating. Instances already created are kept. This cannot be undone.` : ''}
        confirmLabel="Delete template"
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