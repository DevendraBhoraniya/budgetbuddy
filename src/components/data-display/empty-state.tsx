import { Plus } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
  offline?: boolean;
}

export const EmptyState = ({ title, description, action, offline = false }: EmptyStateProps) => (
  <Card className="relative overflow-hidden">
    {/* Ledger ruling confined to a fading band at the top — a fresh ledger page, not a missing feature (§9). */}
    <div
      className="ledger-ruling mask-fade-bottom pointer-events-none absolute inset-x-0 top-0 h-20"
      aria-hidden="true"
    />
    <CardContent className="relative flex flex-col items-center justify-center py-12 text-center">
      <h3 className="text-h3 text-foreground">{offline ? 'Device is offline' : title}</h3>
      <p className="mt-2 max-w-sm text-body text-muted">
        {offline
          ? 'No saved data is available on this device. Reconnect to load it — changes you make now will sync later.'
          : description}
      </p>
      {action && (
        <Button onClick={action.onClick} className="mt-6">
          <Plus className="h-4 w-4" />
          {action.label}
        </Button>
      )}
    </CardContent>
  </Card>
);
