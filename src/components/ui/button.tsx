import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover shadow-sm',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary-hover border border-border shadow-sm',
        destructive: 'bg-error text-white hover:opacity-90 shadow-sm',
        ghost: 'bg-transparent text-foreground hover:bg-surface-hover',
        link: 'bg-transparent text-primary underline-offset-4 hover:underline px-0',
        outline: 'border border-border bg-transparent hover:bg-surface-hover',
        accent: 'bg-accent text-accent-foreground hover:bg-accent-hover shadow-sm',
        light: 'bg-light text-light-foreground hover:bg-light-hover border border-border shadow-sm',
      },
      size: {
        default: 'px-4 py-2.5 text-body-sm h-10',
        sm: 'px-3 py-1.5 text-caption h-8',
        lg: 'px-6 py-3 text-body h-12',
        xl: 'px-8 py-4 text-body-lg h-14',
        icon: 'p-2.5 h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? React.Fragment : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };