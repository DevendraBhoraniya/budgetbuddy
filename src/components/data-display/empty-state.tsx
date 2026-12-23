import { Plus } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
  icon?: React.ReactNode;
}

export const EmptyState = ({
  title,
  description,
  action,
  icon,
}: EmptyStateProps) => {
  return (
    <Card className="border-border/50">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        {icon && (
          <div className="h-16 w-16 rounded-full bg-primary-light text-primary flex items-center justify-center mb-4">
            {icon}
          </div>
        )}
        <h3 className="text-h3 font-semibold text-foreground">{title}</h3>
        <p className="text-body text-muted mt-2 max-w-sm">{description}</p>
        {action && (
          <Button onClick={action.onClick} className="mt-4">
            <Plus className="h-4 w-4 mr-2" />
            {action.label}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};