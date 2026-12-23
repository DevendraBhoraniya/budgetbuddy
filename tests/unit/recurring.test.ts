import { describe, expect, it } from 'vitest';
import { addDays, getNextDate } from '@/utils/recurring';

describe('recurring date math', () => {
  it('advances daily and weekly patterns across month and year boundaries', () => {
    expect(getNextDate('2026-01-31', 'daily')).toBe('2026-02-01');
    expect(getNextDate('2026-12-28', 'weekly')).toBe('2027-01-04');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('advances monthly and yearly patterns with end-of-month clamping', () => {
    expect(getNextDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(getNextDate('2024-02-29', 'yearly')).toBe('2025-02-28');
    expect(getNextDate('2026-12-31', 'yearly')).toBe('2027-12-31');
  });

  it('keeps the date for none and accepts date-time strings', () => {
    expect(getNextDate('2026-05-10', 'none')).toBe('2026-05-10');
    expect(getNextDate('2026-05-10 00:00:00.000Z', 'monthly')).toBe('2026-06-10');
  });
});
