const pad = (value: number): string => String(value).padStart(2, '0');

// Date-only keys are local calendar dates; toISOString() would shift them near midnight.
export const toDateKey = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayISO = (): string => toDateKey(new Date());

export const currentMonthISO = (): string => todayISO().slice(0, 7);

export const parseLocalDate = (value: string): Date =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);

export const formatDate = (iso: string): string =>
  parseLocalDate(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export const formatMonth = (month: string): string =>
  parseLocalDate(`${month}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

export const formatMonthShort = (month: string): string =>
  parseLocalDate(`${month}-01`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });

export const monthKeyOffset = (month: string, offset: number): string =>
  addMonths(`${month}-01`, offset).slice(0, 7);

export const addMonths = (date: string, months: number): string => {
  const value = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  const day = value.getUTCDate();
  value.setUTCDate(1);
  value.setUTCMonth(value.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0)).getUTCDate();
  value.setUTCDate(Math.min(day, lastDay));
  return value.toISOString().slice(0, 10);
};
