import * as React from 'react';
import { Toaster, toast } from 'sonner';
import { cn } from '@/lib/utils';

export const ToastProvider = () => (
  <Toaster
    theme="system"
    className="toaster group"
    toastOptions={{
      classNames: {
        toast: 'group bg-surface border border-border rounded-xl shadow-xl p-4',
        description: 'text-body-sm text-muted',
        actionButton: 'btn-secondary btn-sm',
        cancelButton: 'btn-ghost btn-sm',
        closeButton: 'text-muted hover:text-foreground',
      },
    }}
  />
);

export const Toast = {
  success: (message: string, options?: { description?: string; action?: { label: string; onClick: () => void } }) => {
    toast.success(message, options);
  },
  error: (message: string, options?: { description?: string; action?: { label: string; onClick: () => void } }) => {
    toast.error(message, options);
  },
  info: (message: string, options?: { description?: string; action?: { label: string; onClick: () => void } }) => {
    toast.info(message, options);
  },
  warning: (message: string, options?: { description?: string; action?: { label: string; onClick: () => void } }) => {
    toast.warning(message, options);
  },
  loading: (message: string, options?: { description?: string }) => {
    return toast.loading(message, options);
  },
  dismiss: (toastId?: string | number) => {
    toast.dismiss(toastId);
  },
};