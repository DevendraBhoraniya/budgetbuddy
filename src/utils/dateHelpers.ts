export const todayISO = (): string => new Date().toISOString().split('T')[0];

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
