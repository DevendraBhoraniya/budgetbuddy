import { useCallback, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { UnsyncedChangesError } from '@/services/auth.service';
import { Toast } from '@/components/overlays/toast-provider';
import { LogoutDialog } from '@/components/overlays/logout-dialog';

// Logout that asks before discarding unsynced offline changes, with
// clearly labelled choices instead of a browser confirm().
export const useLogout = (onLoggedOut?: () => void) => {
  const { logout } = useAuth();
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const requestLogout = useCallback(async () => {
    try {
      await logout();
      onLoggedOut?.();
    } catch (error) {
      if (error instanceof UnsyncedChangesError) {
        setPendingCount(error.count);
        return;
      }
      Toast.error(error instanceof Error ? error.message : 'Could not log out.');
    }
  }, [logout, onLoggedOut]);

  const stayLoggedIn = useCallback(() => setPendingCount(null), []);

  const discardAndLogout = useCallback(async () => {
    setBusy(true);
    try {
      await logout(true);
      onLoggedOut?.();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : 'Could not log out.');
    } finally {
      setBusy(false);
      setPendingCount(null);
    }
  }, [logout, onLoggedOut]);

  const logoutDialog = (
    <LogoutDialog
      open={pendingCount !== null}
      pendingCount={pendingCount ?? 0}
      busy={busy}
      onOpenChange={(open) => {
        if (!open && !busy) stayLoggedIn();
      }}
      onStayLoggedIn={stayLoggedIn}
      onDiscard={() => void discardAndLogout()}
    />
  );

  return { requestLogout, logoutDialog };
};
