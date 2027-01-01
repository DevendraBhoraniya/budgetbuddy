import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { FormError } from '@/components/forms/form-error';

type CategoryFormProps = {
  onSubmit: (data: { name: string; type: 'income' | 'expense'; color: string }) => void | Promise<void>;
  defaultValues?: Partial<{ name: string; type: 'income' | 'expense'; color: string }>;
};

export const CategoryForm = ({ onSubmit, defaultValues }: CategoryFormProps) => {
  const [type, setType] = useState<'income' | 'expense'>(defaultValues?.type || 'expense');
  const [color, setColor] = useState(defaultValues?.color || '#145c4e');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSubmitError('');
        setSubmitting(true);
        try {
          const name = (e.target as HTMLFormElement).elements.namedItem('name') as HTMLInputElement;
          await onSubmit({ name: name.value, type, color });
        } catch (err) {
          setSubmitError(err instanceof Error ? err.message : 'Failed to save category. Please try again.');
        } finally {
          setSubmitting(false);
        }
      }}
      className="space-y-5"
    >
      <div className="space-y-1.5">
        <Label htmlFor="category-name">Category Name</Label>
        <Input id="category-name" name="name" defaultValue={defaultValues?.name ?? ''} required />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="category-type">Type</Label>
          <Select value={type} onValueChange={(v: string) => setType(v as 'income' | 'expense')}>
            <SelectTrigger id="category-type" className="w-full">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="expense">Expense</SelectItem>
              <SelectItem value="income">Income</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="category-color">Color</Label>
          <input
            id="category-color"
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="input h-10 cursor-pointer p-1"
          />
        </div>
      </div>
      {submitError && <FormError>{submitError}</FormError>}
      <Button type="submit" className="w-full" size="default" disabled={submitting}>
        {submitting ? 'Saving…' : 'Save Category'}
      </Button>
    </form>
  );
};