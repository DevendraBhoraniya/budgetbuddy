import { LEGAL_POLICY_VERSION } from '@/config/legal';
import type { User } from '@/types';

export const STORAGE_NOTICE_KEY = 'bb_storage_notice_dismissed';
export const PENDING_CONSENT_KEY = 'bb_pending_consent';

export interface ConsentFields {
  acceptedTermsVersion: string;
  acceptedTermsAt: string;
  ageConfirmed: true;
}

interface PendingConsent extends ConsentFields {
  userId: string;
}

export const hasCurrentConsent = (user: User | null): boolean =>
  !!user && user.ageConfirmed === true && user.acceptedTermsVersion === LEGAL_POLICY_VERSION;

export const consentFields = (acceptedAt = new Date().toISOString()): ConsentFields => ({
  acceptedTermsVersion: LEGAL_POLICY_VERSION,
  acceptedTermsAt: acceptedAt,
  ageConfirmed: true,
});

export const readPendingConsent = (userId: string): ConsentFields | null => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PENDING_CONSENT_KEY) || 'null') as Partial<PendingConsent> | null;
    if (!parsed || parsed.userId !== userId || parsed.acceptedTermsVersion !== LEGAL_POLICY_VERSION) return null;
    return {
      acceptedTermsVersion: parsed.acceptedTermsVersion,
      acceptedTermsAt: parsed.acceptedTermsAt || new Date().toISOString(),
      ageConfirmed: true,
    };
  } catch {
    return null;
  }
};

export const savePendingConsent = (userId: string, fields: ConsentFields): void => {
  localStorage.setItem(PENDING_CONSENT_KEY, JSON.stringify({ userId, ...fields }));
};

export const clearPendingConsent = (): void => {
  localStorage.removeItem(PENDING_CONSENT_KEY);
};

// Applies an offline acceptance to the in-memory user until it reaches the server.
export const withPendingConsent = (user: User): User => {
  if (hasCurrentConsent(user)) return user;
  const pending = readPendingConsent(user.id);
  return pending ? { ...user, ...pending } : user;
};
