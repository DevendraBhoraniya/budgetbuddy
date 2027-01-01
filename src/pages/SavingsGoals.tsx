import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useSavingsGoals } from '@/hooks/useSavingsGoals';
import { GoalCard } from '@/components/lists/goal-card';
import { EmptyState } from '@/components/data-display/empty-state';
import { CardSkeleton } from '@/components/data-display/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormError } from '@/components/forms/form-error';
import { Plus } from '@/components/ui/icon';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOnline } from '@/hooks/useOnline';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export const SavingsGoals = () => {
  const { user } = useAuth();
  const online = useOnline();
  const { currency: preferredCurrency } = useCurrency();
  const { goals, add, addAmount, loading } = useSavingsGoals(user?.id ?? '');

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', targetAmount: '', targetDate: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      await add(formData.name, parseFloat(formData.targetAmount), formData.targetDate, preferredCurrency);
      setFormData({ name: '', targetAmount: '', targetDate: '' });
      setOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save savings goal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-foreground">Savings Goals</h1>
          <p className="text-body text-muted mt-1">Track your savings targets and progress</p>
        </div>
        <Button onClick={() => { setFormData({ name: '', targetAmount: '', targetDate: '' }); setOpen(true); }} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Add Goal
        </Button>
      </div>

      {loading && goals.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading savings goals">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          title="No savings goals yet"
          description="Set savings targets and track your progress"
          offline={!online}
          action={{ label: 'Add Goal', onClick: () => { setFormData({ name: '', targetAmount: '', targetDate: '' }); setOpen(true); } }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((g) => (
            <GoalCard
              key={g.id}
              id={g.id}
              name={g.name}
              current={g.currentAmount}
              target={g.targetAmount}
              currency={g.currency}
              targetDate={g.targetDate}
              onAddAmount={addAmount}
            />
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Savings Goal</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="goal-name">Goal Name</Label>
              <Input
                id="goal-name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="goal-target-amount">Target Amount</Label>
                <Input
                  id="goal-target-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.targetAmount}
                  onChange={(e) => setFormData({ ...formData, targetAmount: e.target.value })}
                  required
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-target-date">Target Date</Label>
                <Input
                  id="goal-target-date"
                  type="date"
                  value={formData.targetDate}
                  onChange={(e) => setFormData({ ...formData, targetDate: e.target.value })}
                  required
                />
              </div>
            </div>
            {submitError && <FormError>{submitError}</FormError>}
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? 'Saving…' : 'Save Goal'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};