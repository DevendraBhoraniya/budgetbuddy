import { describe, expect, it } from 'vitest';
import { addMonths, currentMonthISO, formatMonthShort, monthKeyOffset, parseLocalDate, toDateKey, todayISO } from '@/utils/dateHelpers';

describe('date helpers', () => {
  it('formats local calendar dates without UTC shifting', () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(todayISO()).toBe(toDateKey(new Date()));
    expect(currentMonthISO()).toBe(todayISO().slice(0, 7));
  });

  it('parses date-only strings as local midnight', () => {
    const date = parseLocalDate('2026-12-23');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 11, 23, 0]);
  });

  it('offsets month keys across year boundaries', () => {
    expect(monthKeyOffset('2026-12', -1)).toBe('2026-11');
    expect(monthKeyOffset('2026-01', -1)).toBe('2025-12');
    expect(monthKeyOffset('2026-12', 2)).toBe('2027-02');
    expect(formatMonthShort('2026-12')).toMatch(/Dec/);
  });

  it('adds months while clamping to the last day of the month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-12-15', 12)).toBe('2027-12-15');
  });
});
