import type { CSSProperties } from 'react';
import { Toaster, toast } from 'sonner';
import { useTheme } from '@/hooks/useTheme';

const toastTheme = {
  '--normal-bg': 'hsl(var(--surface))',
  '--normal-bg-hover': 'hsl(var(--surface-hover))',
  '--normal-border': 'hsl(var(--border))',
  '--normal-border-hover': 'hsl(var(--border))',
  '--normal-text': 'hsl(var(--foreground))',
  '--success-bg': 'hsl(var(--success-light))',
  '--success-border': 'hsl(var(--success))',
  '--success-text': 'hsl(var(--success-foreground))',
  '--info-bg': 'hsl(var(--info-light))',
  '--info-border': 'hsl(var(--info))',
  '--info-text': 'hsl(var(--info-foreground))',
  '--warning-bg': 'hsl(var(--warning-light))',
  '--warning-border': 'hsl(var(--warning))',
  '--warning-text': 'hsl(var(--warning-foreground))',
  '--error-bg': 'hsl(var(--error-light))',
  '--error-border': 'hsl(var(--error))',
  '--error-text': 'hsl(var(--error-foreground))',
  '--border-radius': 'var(--radius-xl)',
} as CSSProperties;

const actionButtonStyle: CSSProperties = {
  background: 'hsl(var(--primary))',
  color: 'hsl(var(--primary-foreground))',
  borderRadius: 'var(--radius-md)',
  height: 'auto',
  padding: 'var(--space-1) var(--space-3)',
  fontSize: 'var(--text-caption)',
  fontWeight: 'var(--font-weight-medium)',
};

export const ToastProvider = () => {
  const { resolved } = useTheme();
  return (
    <Toaster
      theme={resolved}
      richColors
      style={toastTheme}
      toastOptions={{
        actionButtonStyle,
        classNames: {
          toast: '!shadow-xl !font-sans !text-body-sm',
        },
      }}
    />
  );
};

type ToastOptions = {
  description?: string;
  action?: { label: string; onClick: () => void };
  duration?: number;
};

export const Toast = {
  success: (message: string, options?: ToastOptions) => {
    toast.success(message, options);
  },
  error: (message: string, options?: ToastOptions) => {
    toast.error(message, options);
  },
  info: (message: string, options?: ToastOptions) => {
    toast.info(message, options);
  },
  warning: (message: string, options?: ToastOptions) => {
    toast.warning(message, options);
  },
  loading: (message: string, options?: { description?: string }) => {
    return toast.loading(message, options);
  },
  dismiss: (toastId?: string | number) => {
    toast.dismiss(toastId);
  },
};
