import { Plus } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}

export const EmptyState = ({ title, description, action }: EmptyStateProps) => (
  <Card className="relative overflow-hidden">
    {/* Ledger ruling confined to a fading band at the top — a fresh ledger page, not a missing feature (§9). */}
    <div
      className="ledger-ruling pointer-events-none absolute inset-x-0 top-0 h-20"
      aria-hidden="true"
      style={{ maskImage: 'linear-gradient(to bottom, black 40%, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, black 40%, transparent)' }}
    />
    <CardContent className="relative flex flex-col items-center justify-center py-12 text-center">
      <h3 className="text-h3 text-foreground">{title}</h3>
      <p className="mt-2 max-w-sm text-body text-muted">{description}</p>
      {action && (
        <Button onClick={action.onClick} className="mt-6">
          <Plus className="h-4 w-4" />
          {action.label}
        </Button>
      )}
    </CardContent>
  </Card>
);
