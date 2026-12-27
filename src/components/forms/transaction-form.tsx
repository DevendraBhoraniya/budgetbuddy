import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectItem, SelectTrigger, SelectValue, SelectContent } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { transactionSchema, type TransactionFormData } from '@/utils/validators';
import { PAYMENT_METHODS, CURRENCIES } from '@/constants';
import { useCurrency } from '@/contexts/CurrencyContext';
import { todayISO } from '@/utils/dateHelpers';
import type { Category } from '@/types';

interface TransactionFormProps {
  categories: Category[];
  onSubmit: (data: TransactionFormData) => Promise<void>;
  defaultValues?: Partial<TransactionFormData>;
}

export const TransactionForm = ({ categories, onSubmit, defaultValues }: TransactionFormProps) => {
  const { currency: preferredCurrency } = useCurrency();
  const form = useForm<TransactionFormData>({
    resolver: zodResolver(transactionSchema),
    mode: 'onSubmit',
    defaultValues: {
      type: 'expense',
      amount: '',
      currency: preferredCurrency,
      categoryId: '',
      paymentMethod: 'cash',
      note: '',
      date: todayISO(),
      ...defaultValues,
    },
  });

  const type = form.watch('type');
  const typeCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    const current = form.getValues('categoryId');
    if (categories.some((c) => c.id === current && c.type === type)) return;
    const fallback = categories.find((c) => c.type === type)?.id ?? '';
    if (fallback !== current) form.setValue('categoryId', fallback);
  }, [categories, form, type]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleSubmit = async (data: TransactionFormData) => {
    setSubmitError('');
    setSubmitting(true);
    try {
      await onSubmit(data);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save transaction. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="txn-type">Type</Label>
          <Controller
            name="type"
            control={form.control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="txn-type"
                  className="w-full"
                  aria-invalid={!!form.formState.errors.type}
                  aria-describedby={form.formState.errors.type ? 'txn-type-error' : undefined}
                >
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="expense">Expense</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          {form.formState.errors.type && (
            <span id="txn-type-error" className="text-caption text-error-foreground">{form.formState.errors.type.message}</span>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="txn-amount">Amount</Label>
          <Input
            {...form.register('amount')}
            id="txn-amount"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            className="w-full font-mono tabular-nums"
            aria-invalid={!!form.formState.errors.amount}
            aria-describedby={form.formState.errors.amount ? 'txn-amount-error' : undefined}
          />
          {form.formState.errors.amount && (
            <span id="txn-amount-error" className="text-caption text-error-foreground">{form.formState.errors.amount.message}</span>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="txn-currency">Currency</Label>
          <Controller
            name="currency"
            control={form.control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="txn-currency" className="w-full">
                  <SelectValue placeholder="Currency" />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.symbol} {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="txn-category">Category</Label>
          <Controller
            name="categoryId"
            control={form.control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="txn-category"
                  className="w-full"
                  aria-invalid={!!form.formState.errors.categoryId}
                  aria-describedby={form.formState.errors.categoryId ? 'txn-category-error' : undefined}
                >
                  <SelectValue placeholder={typeCategories.length ? 'Category' : 'No categories'} />
                </SelectTrigger>
                <SelectContent>
                  {typeCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {form.formState.errors.categoryId && (
            <span id="txn-category-error" className="text-caption text-error-foreground">{form.formState.errors.categoryId.message}</span>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="txn-payment-method">Payment Method</Label>
          <Controller
            name="paymentMethod"
            control={form.control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="txn-payment-method" className="w-full">
                  <SelectValue placeholder="Payment Method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((pm) => (
                    <SelectItem key={pm.value} value={pm.value}>{pm.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="txn-date">Date</Label>
          <Input
            {...form.register('date')}
            id="txn-date"
            type="date"
            className="w-full"
            aria-invalid={!!form.formState.errors.date}
            aria-describedby={form.formState.errors.date ? 'txn-date-error' : undefined}
          />
          {form.formState.errors.date && (
            <span id="txn-date-error" className="text-caption text-error-foreground">{form.formState.errors.date.message}</span>
          )}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="txn-note">Note</Label>
        <Input
          {...form.register('note')}
          id="txn-note"
          placeholder="Optional note"
          className="w-full"
        />
      </div>
      {submitError && <p className="text-body-sm text-error-foreground" role="alert">{submitError}</p>}
      <Button type="submit" className="w-full" size="default" disabled={submitting || form.formState.isSubmitting}>
        {submitting || form.formState.isSubmitting ? 'Saving…' : 'Save Transaction'}
      </Button>
    </form>
  );
};
