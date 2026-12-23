import type { RecurrencePattern } from '@/types';
import { addMonths } from '@/utils/dateHelpers';

const dateOnly = (date: string): string => date.slice(0, 10);

export const addDays = (date: string, days: number): string => {
  const value = new Date(`${dateOnly(date)}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const getNextDate = (date: string, pattern: RecurrencePattern): string => {
  switch (pattern) {
    case 'daily': return addDays(date, 1);
    case 'weekly': return addDays(date, 7);
    case 'monthly': return addMonths(date, 1);
    case 'yearly': return addMonths(date, 12);
    default: return date;
  }
};
