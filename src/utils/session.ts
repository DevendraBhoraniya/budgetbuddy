import { pb } from '@/lib/pocketbase';
import { queryClient } from '@/lib/query';
import { clearApiCache } from '@/utils/cache';
import { clearPendingConsent } from '@/utils/consent';

export const SESSION_KEY = 'bb_session';

export const clearStoredSession = (): void => {
  localStorage.removeItem(SESSION_KEY);
  clearPendingConsent();
  pb.authStore.clear();
};

// Ends the local session and drops cached server data.
export const teardownSession = async (): Promise<void> => {
  clearStoredSession();
  queryClient.clear();
  try {
    await clearApiCache();
  } catch {
    // Cache Storage may be unavailable; the session is already ended.
  }
};
