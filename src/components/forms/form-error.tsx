import { AlertTriangle } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

interface FormErrorProps {
  id?: string;
  children: React.ReactNode;
  className?: string;
}

/** Inline validation error: icon + words, never colour alone. */
export const FormError = ({ id, children, className }: FormErrorProps) => (
  <p id={id} role="alert" className={cn('flex items-start gap-1.5 text-body-sm text-error-foreground', className)}>
    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    <span>{children}</span>
  </p>
);