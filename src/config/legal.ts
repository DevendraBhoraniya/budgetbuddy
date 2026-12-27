// Single source of truth for operator facts shown in legal pages and footers.
// Replace every value starting with PLACEHOLDER: before relying on these documents.
// The build warns (without failing) while placeholders remain.

export const LEGAL_POLICY_VERSION = '1.0';
export const LEGAL_LAST_UPDATED = '2026-12-27';

export const PLACEHOLDER_PREFIX = 'PLACEHOLDER:';

export const legalConfig = {
  operatorName: 'PLACEHOLDER: operator legal name',
  contactEmail: 'PLACEHOLDER: contact email address',
  country: 'PLACEHOLDER: operator country',
  address: 'PLACEHOLDER: operator postal address',
  grievanceContact: 'PLACEHOLDER: grievance contact name and email (India DPDP Act 2023)',
  governingLaw: 'PLACEHOLDER: governing law and courts',
};

export const isLegalPlaceholder = (value: string): boolean => value.trim().startsWith(PLACEHOLDER_PREFIX);

export const legalEmailHref = (): string | undefined =>
  isLegalPlaceholder(legalConfig.contactEmail) ? undefined : `mailto:${legalConfig.contactEmail}`;
