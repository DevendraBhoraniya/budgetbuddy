import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' | 'accent' | 'light';
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-medium',
          {
            'bg-primary-light text-primary dark:bg-primary-800 dark:text-primary-foreground': variant === 'default',
            'bg-secondary-light text-secondary dark:bg-secondary-800 dark:text-secondary-foreground': variant === 'secondary',
            'bg-error-light text-error-foreground dark:bg-error-light dark:text-error-foreground': variant === 'destructive',
            'border border-border bg-transparent text-foreground': variant === 'outline',
            'bg-success-light text-success-foreground dark:bg-success-light dark:text-success-foreground': variant === 'success',
            'bg-warning-light text-warning-foreground dark:bg-warning-light dark:text-warning-foreground': variant === 'warning',
            'bg-info-light text-info-foreground dark:bg-info-light dark:text-info-foreground': variant === 'info',
            'bg-accent-light text-accent dark:bg-accent-800 dark:text-accent-foreground': variant === 'accent',
            'bg-light text-light-foreground dark:bg-light-300 dark:text-light-foreground': variant === 'light',
          },
          className
        )}
        {...props}
      />
    );
  }
);
Badge.displayName = 'Badge';

export { Badge };