import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { FormError } from '@/components/forms/form-error';
import { CURRENCIES } from '@/constants';
import type { Currency } from '@/types';
import { useCurrency } from '@/contexts/CurrencyContext';

interface BudgetFormProps {
  onSubmit: (data: { month: string; totalLimit: number; currency: Currency }) => void | Promise<void>;
  defaultValues?: Partial<{ month: string; totalLimit: number; currency: Currency }>;
}

export const BudgetForm = ({ onSubmit, defaultValues }: BudgetFormProps) => {
  const { currency: preferredCurrency } = useCurrency();
  const [currency, setCurrency] = useState(defaultValues?.currency || preferredCurrency);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSubmitError('');
        setSubmitting(true);
        try {
          const formData = new FormData(e.target as HTMLFormElement);
          await onSubmit({
            month: formData.get('month') as string,
            totalLimit: parseFloat(formData.get('totalLimit') as string),
            currency,
          });
        } catch (err) {
          setSubmitError(err instanceof Error ? err.message : 'Failed to save budget. Please try again.');
        } finally {
          setSubmitting(false);
        }
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="budget-month">Month</Label>
          <Input id="budget-month" name="month" type="month" defaultValue={defaultValues?.month ?? ''} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="budget-total-limit">Total Limit</Label>
          <Input id="budget-total-limit" name="totalLimit" type="number" step="0.01" min="0" defaultValue={String(defaultValues?.totalLimit ?? '')} required className="font-mono tabular-nums" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="budget-currency">Currency</Label>
        <Select value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
          <SelectTrigger id="budget-currency">
            <SelectValue placeholder={currency} />
          </SelectTrigger>
          <SelectContent>
            {CURRENCIES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.symbol} {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {submitError && <FormError>{submitError}</FormError>}
      <Button type="submit" className="w-full" size="default" disabled={submitting}>
        {submitting ? 'Saving…' : 'Save Budget'}
      </Button>
    </form>
  );
};