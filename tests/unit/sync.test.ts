import { describe, expect, it } from 'vitest';
import { ClientResponseError } from 'pocketbase';
import { isPermanentSyncError } from '@/utils/sync';

const httpError = (status: number) => new ClientResponseError({ status, data: {} });

describe('isPermanentSyncError', () => {
  it('treats 4xx validation and conflict errors as permanent', () => {
    expect(isPermanentSyncError(httpError(400))).toBe(true);
    expect(isPermanentSyncError(httpError(404))).toBe(true);
    expect(isPermanentSyncError(httpError(409))).toBe(true);
    expect(isPermanentSyncError(httpError(422))).toBe(true);
  });

  it('keeps auth, timeout, rate-limit and server errors retryable', () => {
    expect(isPermanentSyncError(httpError(401))).toBe(false);
    expect(isPermanentSyncError(httpError(403))).toBe(false);
    expect(isPermanentSyncError(httpError(408))).toBe(false);
    expect(isPermanentSyncError(httpError(429))).toBe(false);
    expect(isPermanentSyncError(httpError(500))).toBe(false);
    expect(isPermanentSyncError(new Error('offline'))).toBe(false);
  });
});
