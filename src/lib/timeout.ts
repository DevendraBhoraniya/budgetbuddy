/**
 * Shared timeout for PocketBase requests so a hung call fails and can be retried.
 * Covers Render free cold starts (~30-60s) plus the start.sh backup restore.
 */
export const REQUEST_TIMEOUT_MS = 90000;

/**
 * Wraps a promise with a timeout. If the promise doesn't resolve within
 * `ms` milliseconds, it rejects with a TimeoutError. The original promise
 * continues running in the background but its result is ignored.
 *
 * A timeout must never lose an offline write: callers should treat a
 * timeout as a transient failure and leave the item in the outbox for
 * retry, exactly as they would for a network error.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(`Request timeout after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}
