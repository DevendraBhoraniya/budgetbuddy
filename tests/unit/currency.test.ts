import { describe, expect, it } from 'vitest';
import { convertAmount, sumConverted } from '@/lib/currency';

const rates = { EUR: 1, USD: 1.1 };

describe('currency helpers', () => {
  it('returns the amount unchanged for the same currency without rates', () => {
    expect(convertAmount(50, 'INR', 'INR', null)).toBe(50);
  });

  it('converts through the EUR base table', () => {
    expect(convertAmount(110, 'USD', 'EUR', rates)).toBeCloseTo(100);
    expect(convertAmount(100, 'EUR', 'USD', rates)).toBeCloseTo(110);
  });

  it('returns null when a rate is missing', () => {
    expect(convertAmount(100, 'USD', 'GBP', rates)).toBeNull();
  });

  it('sums converted amounts and propagates null rates', () => {
    expect(sumConverted([1, 2, 3])).toBe(6);
    expect(sumConverted([1, null, 3])).toBeNull();
  });
});
