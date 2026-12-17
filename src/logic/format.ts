/**
 * FILE: src/logic/format.ts
 * PURPOSE: Turns quantities and dates into display text (always Western digits 0-9).
 * USED BY: recipe detail screen, results footer.
 */
import type { Lang, PriceUnit } from '@/data/types';

type UnitKey = 'unit.kg' | 'unit.g' | 'unit.litre' | 'unit.ml' | 'unit.piece';

// Shows at most 2 decimals and drops trailing zeros: 1.5 -> '1.5', 2 -> '2'.
function plain(n: number): string {
  return String(Number(n.toFixed(2)));
}

/**
 * Quantity for display. kg below 1 shows grams; litre below 1 shows ml; piece rounds to the nearest half.
 * Returns the number text and the i18n key of the unit.
 * Example: formatQuantity(0.6, 'kg') -> { text: '600', unitKey: 'unit.g' }; formatQuantity(2, 'kg') -> { text: '2', unitKey: 'unit.kg' }.
 */
export function formatQuantity(quantity: number, unit: PriceUnit): { text: string; unitKey: UnitKey } {
  if (unit === 'kg') {
    return quantity < 1
      ? { text: String(Math.round(quantity * 1000)), unitKey: 'unit.g' }
      : { text: plain(quantity), unitKey: 'unit.kg' };
  }
  if (unit === 'litre') {
    return quantity < 1
      ? { text: String(Math.round(quantity * 1000)), unitKey: 'unit.ml' }
      : { text: plain(quantity), unitKey: 'unit.litre' };
  }
  // Nearest half: double, round, halve.
  return { text: plain(Math.round(quantity * 2) / 2), unitKey: 'unit.piece' };
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * ISO 'YYYY-MM-DD' to a readable Gregorian date with Western digits, computed in UTC so the day never shifts.
 * An invalid string is returned unchanged (a screen must not crash on bad data).
 * Example: formatDate('2026-11-23', 'en') -> '23 November 2026'.
 */
export function formatDate(isoDate: string, lang: Lang): string {
  const m = ISO_DATE.exec(isoDate);
  if (!m) return isoDate;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  // Date.UTC rolls month 13 into the next year, so confirm the date round-trips to the same text.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) return isoDate;
  const locale = { ar: 'ar-SA-u-nu-latn-ca-gregory', en: 'en-GB', fil: 'fil-PH' }[lang];
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}
