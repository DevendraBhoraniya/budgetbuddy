import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOnline } from '@/hooks/useOnline';
import { syncService } from '@/services/sync.service';
import { RefreshCw, Cloud, AlertTriangle, Wifi } from '@/components/ui/icon';
import { Toast } from '@/components/overlays/toast-provider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { describePending, pendingGroups } from '@/utils/sync';
import type { OutboxItem } from '@/types';

export const SyncStatus = () => {
  const online = useOnline();
  const [syncing, setSyncing] = useState(false);
  const [pending, setPending] = useState<OutboxItem[]>([]);

  const refreshPending = useCallback(async () => {
    setPending(await syncService.getPendingItems());
  }, []);

  const runSync = useCallback(async () => {
    await syncService.processOutbox();
    await refreshPending();
  }, [refreshPending]);

  useEffect(() => {
    const handleOnline = () => {
      void runSync();
    };
    const handleSyncStart = () => setSyncing(true);
    const handleSyncEnd = () => {
      setSyncing(false);
      void refreshPending();
    };
    const handleOutboxChange = (event: Event) => {
      const detail = (event as CustomEvent<{ dropped?: number; error?: string }>).detail;
      if (detail?.dropped) {
        Toast.error(
          `${detail.dropped} offline change${detail.dropped === 1 ? '' : 's'} could not be synced and ${detail.dropped === 1 ? 'was' : 'were'} discarded.`,
          { description: detail.error }
        );
      }
      void refreshPending();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('budgetbuddy:sync-start', handleSyncStart);
    window.addEventListener('budgetbuddy:sync-end', handleSyncEnd);
    window.addEventListener('budgetbuddy:outbox-change', handleOutboxChange);
    void refreshPending();
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('budgetbuddy:sync-start', handleSyncStart);
      window.removeEventListener('budgetbuddy:sync-end', handleSyncEnd);
      window.removeEventListener('budgetbuddy:outbox-change', handleOutboxChange);
    };
  }, [refreshPending, runSync]);

  const summary = useMemo(() => describePending(pending), [pending]);
  const groups = useMemo(() => pendingGroups(pending), [pending]);
  const hasPending = pending.length > 0;

  const handleSync = () => {
    if (!online) return;
    void runSync().catch(() => undefined);
  };

  const statusLabel = !online
    ? hasPending ? `Offline, ${summary} pending` : 'Offline'
    : syncing
      ? hasPending ? `Syncing ${summary}` : 'Syncing'
      : hasPending
        ? `${summary} pending`
        : 'Synced';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Sync status: ${statusLabel}`}
          className="flex min-h-11 max-w-[45vw] items-center gap-2 rounded-lg bg-muted px-3 py-1 text-caption font-mono text-foreground transition-fast hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:max-w-none"
        >
          {!online ? (
            <>
              <Wifi className="h-3 w-3 shrink-0 text-error-foreground" aria-hidden="true" />
              <span className="shrink-0 text-error-foreground">Offline</span>
              {hasPending && <span className="truncate text-muted">· {summary} pending</span>}
            </>
          ) : syncing ? (
            <>
              <RefreshCw className="h-3 w-3 shrink-0 animate-spin text-link" aria-hidden="true" />
              <span className="shrink-0">Syncing…</span>
              {hasPending && <span className="truncate text-muted">· {summary}</span>}
            </>
          ) : hasPending ? (
            <>
              <AlertTriangle className="h-3 w-3 shrink-0 text-warning-foreground" aria-hidden="true" />
              <span className="truncate text-warning-foreground">{summary} pending</span>
            </>
          ) : (
            <>
              <Cloud className="h-3 w-3 shrink-0 text-success-foreground" aria-hidden="true" />
              <span className="shrink-0 text-success-foreground">Synced</span>
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end" className="w-64 p-2">
        <DropdownMenuLabel className="px-2 py-1.5 text-body-sm text-foreground">
          {!online ? 'Device offline' : syncing ? 'Syncing changes' : hasPending ? 'Pending changes' : 'All synced'}
        </DropdownMenuLabel>
        {groups.length > 0 && (
          <ul className="space-y-1 border-t border-border-subtle px-2 py-2 text-body-sm">
            {groups.map((group) => (
              <li key={group.collection}>
                {group.count} {group.label}
              </li>
            ))}
          </ul>
        )}
        <p className="px-2 py-1.5 text-caption text-muted">
          {!online
            ? hasPending
              ? 'Changes are saved on this device and will sync when you reconnect.'
              : 'Data saved on this device stays available.'
            : syncing
              ? 'Sending pending changes to the server.'
              : hasPending
                ? 'Not yet synced to the server.'
                : 'All changes are synced.'}
        </p>
        {online && hasPending && (
          <DropdownMenuItem
            disabled={syncing}
            onSelect={(event) => {
              event.preventDefault();
              handleSync();
            }}
            className="justify-center gap-2 font-medium"
          >
            <RefreshCw className={syncing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
            Sync now
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
