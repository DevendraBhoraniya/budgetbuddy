import { API_CACHE_NAME } from '@/constants';

// The service worker caches PocketBase API responses; they must not survive a logout.
export const clearApiCache = async (): Promise<void> => {
  if (typeof caches === 'undefined') return;
  await caches.delete(API_CACHE_NAME);
};
