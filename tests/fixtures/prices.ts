/**
 * FILE: tests/fixtures/prices.ts
 * PURPOSE: A tiny hand-made price list with easy numbers, for the logic unit tests.
 * USED BY: cost, filter and prices tests.
 */
import type { PriceEntry, PriceMap } from '@/data/types';

// Builds one price entry. needs_review defaults to false.
export function price(ingredientId: string, unit: PriceEntry['unit'], priceSAR: number, needs_review = false): PriceEntry {
  return { ingredientId, unit, priceSAR, needs_review };
}

// Known numbers: rice 8 SAR/kg, chicken 10 SAR/kg, milk 6 SAR/litre, eggs 1 SAR/piece, nuts 40 SAR/kg, fish 50 SAR/kg.
// Staples (salt, oil) are deliberately NOT here: they must never need a price (AC-C4).
export const FIXTURE_PRICES: PriceMap = {
  rice: price('rice', 'kg', 8),
  chicken: price('chicken', 'kg', 10),
  milk: price('milk', 'litre', 6),
  eggs: price('eggs', 'piece', 1),
  nuts: price('nuts', 'kg', 40),
  fish: price('fish', 'kg', 50),
};
