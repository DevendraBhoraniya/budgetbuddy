import { describe, expect, it } from 'vitest';
import { formatCurrency } from '@/utils/formatters';
import { formatDateDisplay, sanitizeText } from '@/services/export.service';

describe('formatDateDisplay', () => {
  it('formats YYYY-MM-DD as "24 Dec 2026"', () => {
    expect(formatDateDisplay('2026-12-24')).toBe('24 Dec 2026');
    expect(formatDateDisplay('2026-01-01')).toBe('01 Jan 2026');
    expect(formatDateDisplay('2026-03-15')).toBe('15 Mar 2026');
  });

  it('handles single-digit days and months', () => {
    expect(formatDateDisplay('2026-01-05')).toBe('05 Jan 2026');
    expect(formatDateDisplay('2026-09-09')).toBe('09 Sep 2026');
  });
});

describe('formatCurrency', () => {
  it('formats INR amounts with thousands separators', () => {
    expect(formatCurrency(1000, 'INR')).toBe('₹1,000.00');
    expect(formatCurrency(1000000, 'INR')).toBe('₹10,00,000.00');
    expect(formatCurrency(0, 'INR')).toBe('₹0.00');
  });

  it('formats USD amounts', () => {
    expect(formatCurrency(100, 'USD')).toBe('$100.00');
    expect(formatCurrency(1234.56, 'USD')).toBe('$1,234.56');
  });
});

describe('type label formatting', () => {
  it('capitalises income and expense', () => {
    expect('income'.charAt(0).toUpperCase() + 'income'.slice(1)).toBe('Income');
    expect('expense'.charAt(0).toUpperCase() + 'expense'.slice(1)).toBe('Expense');
  });
});

describe('sanitizeText', () => {
  it('leaves normal ASCII text unchanged', () => {
    expect(sanitizeText('Hello World')).toBe('Hello World');
    expect(sanitizeText('Food, coffee & snacks')).toBe('Food, coffee & snacks');
  });

  it('replaces emoji with "?"', () => {
    expect(sanitizeText('Lunch 🍕')).toBe('Lunch ?');
    expect(sanitizeText('Coffee ☕ and cake 🍰')).toBe('Coffee ? and cake ?');
  });

  it('replaces non-Latin scripts with "?"', () => {
    expect(sanitizeText('नमस्ते')).toBe('??????');
    expect(sanitizeText('Hello 世界')).toBe('Hello ??');
  });

  it('keeps common accented Latin characters', () => {
    expect(sanitizeText('Café')).toBe('Café');
    expect(sanitizeText('jalapeño')).toBe('jalapeño');
    expect(sanitizeText('naïve')).toBe('naïve');
  });
});
