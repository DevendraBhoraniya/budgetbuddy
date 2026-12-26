import { UnsyncedChangesError } from '@/services/auth.service';
import { Toast } from '@/components/overlays/toast-provider';

export const logoutWithConfirm = async (logout: (force?: boolean) => Promise<void>): Promise<boolean> => {
  try {
    await logout();
    return true;
  } catch (error) {
    if (error instanceof UnsyncedChangesError) {
      if (!window.confirm(error.message)) return false;
      await logout(true);
      return true;
    }
    Toast.error(error instanceof Error ? error.message : 'Could not log out.');
    return false;
  }
};
