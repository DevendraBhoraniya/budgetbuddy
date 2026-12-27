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

  const handleDelete = (id: string) => {
    setActionError('');
    void remove(id).catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Recurring Transactions</h1>
          <p className="text-body text-muted mt-1">Manage recurring income and expense templates</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => void handleGenerate()} disabled={loading} className="min-w-44">
            {loading ? 'Generating…' : 'Generate Instances'}
          </Button>
          <Button onClick={() => setOpen(true)}>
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pattern</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell><span className="capitalize">{t.recurrencePattern}</span></TableCell>
                    <TableCell>
                      <Badge variant={t.type === 'income' ? 'success' : 'destructive'}>{t.type}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{formatConverted(convert(t.amount, t.currency), appCurrency)}</TableCell>
                    <TableCell className="capitalize">{t.categoryName}</TableCell>
                    <TableCell className="text-muted">{formatDate(t.date)}</TableCell>
                    <TableCell className="text-muted">{t.recurrenceEndDate ? formatDate(t.recurrenceEndDate) : '—'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="text-error-foreground hover:opacity-80" onClick={() => void handleDelete(t.id)}>Delete</Button>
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
                    <TableCell colSpan={7} className="py-8 text-center text-muted">
                      {online ? 'No recurring templates yet' : offlineEmptyMessage('recurring templates')}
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Category</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {instances.filter((t) => t.parentTransactionId).map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-muted">{formatDate(t.date)}</TableCell>
                    <TableCell>
                      <Badge variant={t.type === 'income' ? 'success' : 'destructive'}>{t.type}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{formatConverted(convert(t.amount, t.currency), appCurrency)}</TableCell>
                    <TableCell className="capitalize">{t.categoryName}</TableCell>
                  </TableRow>
                ))}
                {!loading && instances.filter((t) => t.parentTransactionId).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted">
                      {online ? 'No instances generated yet' : offlineEmptyMessage('instances')}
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
            {submitError && <p className="text-body-sm text-error-foreground" role="alert">{submitError}</p>}
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? 'Saving…' : 'Add Recurring'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};