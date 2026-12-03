import { describe, expect, it } from 'vitest';
import { formatDate, formatQuantity } from '@/logic/format';

describe('formatQuantity', () => {
  it('kg below 1 shows grams', () => {
    expect(formatQuantity(0.6, 'kg')).toEqual({ text: '600', unitKey: 'unit.g' });
    expect(formatQuantity(0.3, 'kg')).toEqual({ text: '300', unitKey: 'unit.g' });
  });
  it('kg at or above 1 stays kg', () => {
    expect(formatQuantity(2, 'kg')).toEqual({ text: '2', unitKey: 'unit.kg' });
    expect(formatQuantity(1.25, 'kg')).toEqual({ text: '1.25', unitKey: 'unit.kg' });
    expect(formatQuantity(1, 'kg')).toEqual({ text: '1', unitKey: 'unit.kg' });
  });
  it('litre below 1 shows ml', () => {
    expect(formatQuantity(0.25, 'litre')).toEqual({ text: '250', unitKey: 'unit.ml' });
    expect(formatQuantity(1.5, 'litre')).toEqual({ text: '1.5', unitKey: 'unit.litre' });
  });
  it('piece rounds to the nearest half', () => {
    expect(formatQuantity(2, 'piece')).toEqual({ text: '2', unitKey: 'unit.piece' });
    expect(formatQuantity(1.4, 'piece')).toEqual({ text: '1.5', unitKey: 'unit.piece' });
    expect(formatQuantity(1.9, 'piece')).toEqual({ text: '2', unitKey: 'unit.piece' });
    expect(formatQuantity(2.6, 'piece')).toEqual({ text: '2.5', unitKey: 'unit.piece' });
  });
  it('uses Western digits', () => {
    expect(formatQuantity(1.5, 'kg').text).toMatch(/^[0-9.]+$/);
  });
});

describe('formatDate', () => {
  it.each(['en', 'ar'] as const)('%s: contains 23 and 2026 in Western digits', (lang) => {
    const text = formatDate('2026-11-23', lang);
    expect(text).toContain('23');
    expect(text).toContain('2026');
    expect(text).not.toMatch(/[٠-٩]/);
  });
  it('does not shift the day (UTC)', () => {
    expect(formatDate('2026-01-01', 'en')).toContain('1 January 2026');
    expect(formatDate('2026-12-31', 'en')).toContain('31 December 2026');
  });
  it('returns invalid input unchanged instead of crashing', () => {
    expect(formatDate('not-a-date', 'en')).toBe('not-a-date');
    expect(formatDate('2026-13-45', 'ar')).toBe('2026-13-45');
  });
});
