// Single source of truth for operator facts shown in legal pages and footers.
// Keep values free of PLACEHOLDER: once known — the build warns while any remain.

export const LEGAL_POLICY_VERSION = '1.0';
export const LEGAL_LAST_UPDATED = '2026-12-28';

export const PLACEHOLDER_PREFIX = 'PLACEHOLDER:';

export const legalConfig = {
  operatorName: 'Devendra Bhoraniya',
  contactEmail: 'bhoraniyadevendra@gmail.com',
  country: 'India',
  address: 'India',
  grievanceContact: 'Devendra Bhoraniya (bhoraniyadevendra@gmail.com)',
  governingLaw: 'the laws of India, with exclusive jurisdiction of the courts in India',
};

export const isLegalPlaceholder = (value: string): boolean => value.trim().startsWith(PLACEHOLDER_PREFIX);

export const legalEmailHref = (): string | undefined =>
  isLegalPlaceholder(legalConfig.contactEmail) ? undefined : `mailto:${legalConfig.contactEmail}`;

export const legalLocation = (): string =>
  legalConfig.address === legalConfig.country
    ? legalConfig.country
    : `${legalConfig.address}, ${legalConfig.country}`;
