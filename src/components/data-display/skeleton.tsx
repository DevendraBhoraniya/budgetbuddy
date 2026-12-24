import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';

export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-light', className)} />
);

export const CardSkeleton = ({ className }: { className?: string }) => (
  <Card className={className}>
    <CardContent className="space-y-3 p-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-3 w-32" />
    </CardContent>
  </Card>
);

export const TableSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div className="space-y-2 p-4" role="status" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => (
      <Skeleton key={i} className="h-10 w-full" />
    ))}
  </div>
);

export const PageSkeleton = () => (
  <div className="w-full space-y-6" role="status" aria-label="Loading">
    <div className="space-y-2">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-4 w-36" />
    </div>
    <div className="grid gap-4 sm:grid-cols-3">
      <CardSkeleton />
      <CardSkeleton />
      <CardSkeleton />
    </div>
    <Card>
      <CardContent className="space-y-3 p-5">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-64 w-full" />
      </CardContent>
    </Card>
  </div>
);
