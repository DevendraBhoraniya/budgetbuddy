import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { FormError } from '@/components/forms/form-error';
import { CURRENCIES } from '@/constants';
import type { Currency } from '@/types';
import { useCurrency } from '@/contexts/CurrencyContext';
import { Switch } from '@/components/ui/switch';

interface BillReminderFormProps {
  onSubmit: (data: { name: string; amount: number; dueDate: string; currency: Currency; repeatMonthly: boolean }) => void | Promise<void>;
  defaultValues?: Partial<{ name: string; amount: number; dueDate: string; currency: Currency; repeatMonthly: boolean }>;
}

export const BillReminderForm = ({ onSubmit, defaultValues }: BillReminderFormProps) => {
  const { currency: preferredCurrency } = useCurrency();
  const [currency, setCurrency] = useState(defaultValues?.currency || preferredCurrency);
  const [repeatMonthly, setRepeatMonthly] = useState(defaultValues?.repeatMonthly ?? false);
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
            name: formData.get('name') as string,
            amount: parseFloat(formData.get('amount') as string),
            dueDate: formData.get('dueDate') as string,
            currency,
            repeatMonthly,
          });
        } catch (err) {
          setSubmitError(err instanceof Error ? err.message : 'Failed to save bill reminder. Please try again.');
        } finally {
          setSubmitting(false);
        }
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bill-name">Bill Name</Label>
          <Input id="bill-name" name="name" defaultValue={defaultValues?.name ?? ''} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bill-amount">Amount</Label>
          <Input id="bill-amount" name="amount" type="number" step="0.01" min="0" defaultValue={String(defaultValues?.amount ?? '')} required className="font-mono tabular-nums" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bill-due-date">Due Date</Label>
          <Input id="bill-due-date" name="dueDate" type="date" defaultValue={defaultValues?.dueDate ?? ''} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bill-currency">Currency</Label>
          <Select value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
            <SelectTrigger id="bill-currency">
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
      </div>
      <div className="flex items-center gap-2">
        <Switch
          id="repeatMonthly"
          name="repeatMonthly"
          checked={repeatMonthly}
          onCheckedChange={setRepeatMonthly}
        />
        <Label htmlFor="repeatMonthly" className="text-body-sm text-muted cursor-pointer">Repeat monthly</Label>
      </div>
      {submitError && <FormError>{submitError}</FormError>}
      <Button type="submit" className="w-full" size="default" disabled={submitting}>
        {submitting ? 'Saving…' : 'Save Reminder'}
      </Button>
    </form>
  );
};