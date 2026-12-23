import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatConverted } from '@/utils/formatters';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useState } from 'react';
import { Target, Plus } from '@/components/ui/icon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface GoalCardProps {
  id: string;
  name: string;
  current: number;
  target: number;
  currency: string;
  targetDate: string;
  onAddAmount?: (id: string, amount: number) => Promise<unknown>;
}

export const GoalCard = ({
  id,
  name,
  current,
  target,
  currency,
  targetDate,
  onAddAmount,
}: GoalCardProps) => {
  const { currency: appCurrency, convert } = useCurrency();
  const convertedCurrent = convert(current, currency);
  const convertedTarget = convert(target, currency);
  const [addAmountOpen, setAddAmountOpen] = useState(false);
  const [addAmount, setAddAmount] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  const progress = target > 0 ? (current / target) * 100 : 0;
  const isComplete = progress >= 100;

  const handleAddAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(addAmount);
    if (!amount || amount <= 0 || !onAddAmount) return;
    setAdding(true);
    setAddError('');
    try {
      await onAddAmount(id, amount);
      setAddAmount('');
      setAddAmountOpen(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add amount.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <Card className={isComplete ? 'border-success/30 bg-success-light/20' : ''}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-accent-light text-accent">
              <Target className="h-4 w-4" />
            </div>
            <h4 className="text-body font-semibold">{name}</h4>
          </div>
          {isComplete && <Badge variant="success" className="shrink-0">Complete</Badge>}
        </div>

        <div className="flex justify-between mb-2">
          <span className="text-body text-mono text-foreground">
            {formatConverted(convertedCurrent, appCurrency)}
          </span>
          <span className="text-body text-mono text-muted">
            {formatConverted(convertedTarget, appCurrency)}
          </span>
        </div>

        <Progress value={Math.min(progress, 100)} className="h-2.5 mb-3" />

        <div className="flex justify-between text-caption text-muted">
          <span>{Math.min(progress, 100).toFixed(0)}% complete</span>
          <span>Due: {targetDate}</span>
        </div>

        {!isComplete && onAddAmount && (
          <Button variant="outline" size="sm" className="w-full mt-3" onClick={() => setAddAmountOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Add Amount
          </Button>
        )}

        {onAddAmount && (
          <Dialog open={addAmountOpen} onOpenChange={setAddAmountOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Add to "{name}"</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddAmount} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Amount to add</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={addAmount}
                  onChange={(e) => setAddAmount(e.target.value)}
                  required
                  className="font-mono tabular-nums"
                  autoFocus
                />
              </div>
              {addError && <p className="text-sm text-error" role="alert">{addError}</p>}
              <DialogFooter>
                <Button type="submit" className="w-full" disabled={adding}>
                  {adding ? 'Adding...' : 'Add Amount'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        )}
      </CardContent>
    </Card>
  );
};