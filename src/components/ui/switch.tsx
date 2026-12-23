import * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/lib/utils';

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    className={cn(
      'peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-border',
      'bg-neutral-300 dark:bg-neutral-600',
      'peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2',
      'peer-aria-disabled:opacity-50 peer-aria-disabled:cursor-not-allowed',
      'data-[state=checked]:bg-primary data-[state=checked]:border-primary',
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitive.Thumb className={cn(
      'pointer-events-none block h-5 w-5 rounded-full bg-background shadow-sm',
      'transition-transform duration-200 ease-out',
      'data-[state=checked]:translate-x-5'
    )} />
  </SwitchPrimitive.Root>
));
Switch.displayName = SwitchPrimitive.Root.displayName;

export { Switch };