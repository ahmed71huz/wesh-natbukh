/**
 * FILE: src/logic/prices.ts
 * PURPOSE: Small helpers about the price list.
 * USED BY: useResults hook (shows the "sample prices" notice).
 */
import type { PriceMap } from '@/data/types';

/**
 * True if any price is still a sample price (needs_review === true).
 * Example: a map with one needs_review: true entry -> true; an empty map -> false.
 */
export function hasUnreviewedPrices(prices: PriceMap): boolean {
  return Object.values(prices).some((p) => p.needs_review === true);
}
