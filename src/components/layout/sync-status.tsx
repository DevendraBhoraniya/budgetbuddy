import { useState, useEffect, useCallback } from 'react';
import { isOnline } from '@/lib/db';
import { syncService } from '@/services/sync.service';
import { RefreshCw, Cloud, AlertTriangle, Wifi } from '@/components/ui/icon';
import { Toast } from '@/components/overlays/toast-provider';

export const SyncStatus = () => {
  const [online, setOnline] = useState(isOnline());
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const refreshPending = useCallback(async () => {
    const count = await syncService.getPendingCount();
    setPendingCount(count);
  }, []);

  const runSync = useCallback(async () => {
    await syncService.processOutbox();
    await refreshPending();
  }, [refreshPending]);

  useEffect(() => {
    const handleOnline = async () => {
      setOnline(true);
      await runSync();
    };
    const handleOffline = () => setOnline(false);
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
    window.addEventListener('offline', handleOffline);
    window.addEventListener('budgetbuddy:outbox-change', handleOutboxChange);
    void refreshPending();
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('budgetbuddy:outbox-change', handleOutboxChange);
    };
  }, [refreshPending, runSync]);

  const handleSync = async () => {
    if (!online) return;
    setSyncing(true);
    try {
      await runSync();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-muted text-caption font-mono">
      {!online ? (
        <>
          <Wifi className="h-3 w-3 text-error-foreground" />
          <span className="text-error-foreground">Offline</span>
        </>
      ) : syncing ? (
        <>
          <RefreshCw className="h-3 w-3 animate-spin text-primary" />
          <span>Syncing…</span>
        </>
      ) : pendingCount > 0 ? (
        <>
          <AlertTriangle className="h-3 w-3 text-warning-foreground" />
          <span className="text-warning-foreground">{pendingCount} pending</span>
          <button onClick={handleSync} className="text-caption underline hover:text-foreground">Sync now</button>
        </>
      ) : (
        <>
          <Cloud className="h-3 w-3 text-success-foreground" />
          <span className="text-success-foreground">Synced</span>
        </>
      )}
    </div>
  );
};
