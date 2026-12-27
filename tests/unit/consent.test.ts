import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  PENDING_CONSENT_KEY,
  STORAGE_NOTICE_KEY,
  clearPendingConsent,
  consentFields,
  hasCurrentConsent,
  readPendingConsent,
  savePendingConsent,
  withPendingConsent,
} from '@/utils/consent';
import { LEGAL_POLICY_VERSION } from '@/config/legal';
import type { User } from '@/types';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
});

const user = (overrides: Partial<User> = {}): User => ({
  id: 'u1',
  email: 'u@test.local',
  fullName: 'User',
  role: 'user',
  isActive: true,
  currency: 'INR',
  ...overrides,
});

beforeEach(() => store.clear());

describe('consent helpers', () => {
  it('requires both the current version and age confirmation', () => {
    expect(hasCurrentConsent(null)).toBe(false);
    expect(hasCurrentConsent(user())).toBe(false);
    expect(hasCurrentConsent(user({ acceptedTermsVersion: LEGAL_POLICY_VERSION }))).toBe(false);
    expect(hasCurrentConsent(user({ acceptedTermsVersion: LEGAL_POLICY_VERSION, ageConfirmed: true }))).toBe(true);
    expect(hasCurrentConsent(user({ acceptedTermsVersion: '0.9', ageConfirmed: true }))).toBe(false);
  });

  it('builds versioned consent fields', () => {
    const fields = consentFields('2026-01-01T00:00:00.000Z');
    expect(fields).toEqual({
      acceptedTermsVersion: LEGAL_POLICY_VERSION,
      acceptedTermsAt: '2026-01-01T00:00:00.000Z',
      ageConfirmed: true,
    });
  });

  it('stores, reads and clears offline pending consent per user', () => {
    const fields = consentFields('2026-01-01T00:00:00.000Z');
    savePendingConsent('u1', fields);
    expect(readPendingConsent('u1')).toEqual(fields);
    expect(readPendingConsent('u2')).toBeNull();
    clearPendingConsent();
    expect(store.has(PENDING_CONSENT_KEY)).toBe(false);
  });

  it('ignores corrupt pending consent data', () => {
    store.set(PENDING_CONSENT_KEY, 'not json');
    expect(readPendingConsent('u1')).toBeNull();
  });

  it('applies a pending acceptance to a stale user record', () => {
    const fields = consentFields('2026-01-01T00:00:00.000Z');
    savePendingConsent('u1', fields);
    expect(withPendingConsent(user())).toMatchObject(fields);
    expect(hasCurrentConsent(withPendingConsent(user()))).toBe(true);
  });

  it('leaves an already-current user untouched', () => {
    const current = user({ acceptedTermsVersion: LEGAL_POLICY_VERSION, ageConfirmed: true, acceptedTermsAt: 'old' });
    savePendingConsent('u1', consentFields('new'));
    expect(withPendingConsent(current)).toBe(current);
    expect(STORAGE_NOTICE_KEY).toBe('bb_storage_notice_dismissed');
  });
});
