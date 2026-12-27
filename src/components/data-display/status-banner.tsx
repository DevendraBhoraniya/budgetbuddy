import { cn } from '@/lib/utils';

type StatusBannerProps = {
  variant: 'success' | 'error' | 'info' | 'warning';
  children: React.ReactNode;
  className?: string;
};

const VARIANTS = {
  success: 'border-success/20 bg-success-light text-success-foreground',
  error: 'border-error/20 bg-error-light text-error-foreground',
  info: 'border-info/20 bg-info-light text-info-foreground',
  warning: 'border-warning/20 bg-warning-light text-warning-foreground',
} as const;

export const StatusBanner = ({ variant, children, className }: StatusBannerProps) => (
  <div
    className={cn('rounded-lg border p-3 text-body-sm', VARIANTS[variant], className)}
    role={variant === 'error' ? 'alert' : 'status'}
  >
    {children}
  </div>
);
