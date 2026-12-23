import { ClientResponseError } from 'pocketbase';

// 401/403 may resolve after re-authentication and 408/429 are transient.
const TRANSIENT_CLIENT_STATUSES = [401, 403, 408, 429];

// Other 4xx responses (validation failures, missing records, conflicts) will never
// succeed on retry, so the outbox drops them instead of retrying forever.
export const isPermanentSyncError = (error: unknown): boolean =>
  error instanceof ClientResponseError &&
  error.status >= 400 &&
  error.status < 500 &&
  !TRANSIENT_CLIENT_STATUSES.includes(error.status);
