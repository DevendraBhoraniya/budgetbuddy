import { useState } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { STORAGE_NOTICE_KEY } from '@/utils/consent';

export const StorageNotice = () => {
  const { navigate, path } = useNavigation();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(STORAGE_NOTICE_KEY) === '1');

  if (dismissed || path === '/cookies') return null;

  const dismiss = () => {
    localStorage.setItem(STORAGE_NOTICE_KEY, '1');
    setDismissed(true);
  };

  return (
    <aside className="border-b border-border-subtle bg-surface px-4 py-2.5 lg:px-6" aria-label="Storage notice">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-body-sm text-muted">
          BudgetBuddy only stores what it needs to work — your session, preferences and offline changes. No tracking or
          ads.{' '}
          <a
            href="/cookies"
            onClick={(e) => {
              e.preventDefault();
              navigate('/cookies');
            }}
            className="inline-flex min-h-11 items-center text-link underline-offset-4 hover:underline sm:min-h-0"
          >
            Cookie &amp; storage policy
          </a>
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 self-start rounded-md px-2.5 py-1 text-body-sm font-medium text-foreground transition-fast hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-auto"
        >
          Dismiss
        </button>
      </div>
    </aside>
  );
};
