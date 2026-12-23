import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useSavingsGoals } from '@/hooks/useSavingsGoals';
import { GoalCard } from '@/components/lists/goal-card';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus } from '@/components/ui/icon';
import { useCurrency } from '@/contexts/CurrencyContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export const SavingsGoals = () => {
  const { user } = useAuth();
  const { currency: preferredCurrency } = useCurrency();
  const { goals, add, addAmount } = useSavingsGoals(user?.id ?? '');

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
        <Button onClick={() => { setFormData({ name: '', targetAmount: '', targetDate: '' }); setOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Add Goal
        </Button>
      </div>

      {goals.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary-light text-primary">
              <Plus className="h-8 w-8" />
            </div>
            <h3 className="text-h3 font-semibold mb-2">No savings goals yet</h3>
            <p className="text-body text-muted mb-6">Set savings targets and track your progress.</p>
            <Button onClick={() => { setFormData({ name: '', targetAmount: '', targetDate: '' }); setOpen(true); }}>
              Add Goal
            </Button>
          </CardContent>
        </Card>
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
            <div className="grid grid-cols-2 gap-4">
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
            {submitError && <p className="text-sm text-error" role="alert">{submitError}</p>}
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? 'Saving...' : 'Save Goal'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};