/**
 * FILE: src/logic/cost.ts
 * PURPOSE: ALL cost arithmetic of the app lives here. Screens never calculate money; they call these functions.
 * USED BY: filter.ts (budget check), results and recipe-detail screens, Money component (rounding helpers).
 *
 * THE FIVE COST RULES (read this first)
 *
 * 1. Portion rule (AC-C1, AC-3.5). A recipe lists what ONE adult needs. A child eats CHILD_PORTION of an adult
 *    (set in src/config/config.ts, the only place that number is written).
 *    multiplier = adults + children * CHILD_PORTION
 *
 * 2. Proportional cost (AC-C2). cost = required quantity x unit price. We never round up to whole packs.
 *
 * 3. Missing-only (AC-C3). Ingredients the user already has ("on hand") cost 0 for the budget.
 *    A recipe fits the budget when its MISSING cost is <= the budget (equal passes).
 *
 * 4. Pantry staples (AC-C4). Salt, pepper, oil and water (PANTRY_STAPLES in config) are never priced,
 *    never listed as "buy", and never change the cost, even if a recipe lists them.
 *
 * 5. Rounding only for display (AC-C5). Everything here stays unrounded. Only roundSar() (cards) and
 *    roundRowSar() (detail rows) round, and only at the moment of showing a number.
 *
 * WORKED EXAMPLE
 *   Recipe: rice dish, 200 g rice per adult. Household: 2 adults + 2 children. Rice costs 8 SAR per kg.
 *   Rule 1: multiplier = 2 + 2 * CHILD_PORTION = 3.0
 *   Required quantity: 200 g x 3.0 = 600 g = 0.6 kg
 *   Rule 2: cost = 0.6 kg x 8 SAR/kg = 4.80 SAR
 *   Rule 3: if the user has rice on hand, missing cost = 0 (full cost is still 4.80).
 *   Rule 5: a card shows roundSar(4.8) = 5 SAR, a detail row shows roundRowSar(4.8) = 4.8 SAR.
 */
import { CHILD_PORTION, PANTRY_STAPLES } from '@/config/config';
import type { PriceMap, PriceUnit, Recipe, RecipeUnit } from '@/data/types';

// Tolerance for float noise when comparing "missing cost <= budget" (e.g. 49.99999999999999 vs 50).
export const COST_EPSILON = 1e-9;
// 1 kg = 1000 g and 1 litre = 1000 ml. The ONLY conversion factor in the app.
export const UNITS_PER_BASE = 1000;

/**
 * Rule 1: how many "adult portions" the household eats.
 * The third parameter exists only so tests can try another child portion; the app uses the config value.
 * Example: getPortionMultiplier(2, 2) -> 3.0 (with CHILD_PORTION from config).
 */
export function getPortionMultiplier(adults: number, children: number, childPortion: number = CHILD_PORTION): number {
  return adults + children * childPortion;
}

// For each recipe unit: the price unit of the same kind (weight, volume or count) and whether it is the small unit.
const UNIT_TABLE: Record<RecipeUnit, { base: PriceUnit; small: boolean }> = {
  g: { base: 'kg', small: true },
  kg: { base: 'kg', small: false },
  ml: { base: 'litre', small: true },
  litre: { base: 'litre', small: false },
  piece: { base: 'piece', small: false },
};

/**
 * Converts a recipe quantity into the unit its price is quoted in.
 * Throws if the two units measure different things (grams cannot become litres).
 * Example: convertQuantity(200, 'g', 'kg') -> 0.2; convertQuantity(1500, 'ml', 'litre') -> 1.5.
 */
export function convertQuantity(quantity: number, from: RecipeUnit, to: PriceUnit): number {
  const entry = UNIT_TABLE[from];
  if (!entry || entry.base !== to) {
    throw new Error(`Cannot convert ${String(from)} to ${String(to)}`);
  }
  return entry.small ? quantity / UNITS_PER_BASE : quantity;
}

/**
 * Rule 4 helper: is this ingredient a pantry staple (always at home, never priced)?
 * Pass your own list to change the behaviour; the default is PANTRY_STAPLES from config.
 * Example: isStaple('salt') -> true; isStaple('rice') -> false.
 */
export function isStaple(ingredientId: string, staples: readonly string[] = PANTRY_STAPLES): boolean {
  return staples.includes(ingredientId);
}

// 'staple' = free, 'have' = the user owns it, 'buy' = must be bought (counts toward the budget).
export type LineStatus = 'staple' | 'have' | 'buy';

// One ingredient line of a recipe after calculation.
export interface CostLine {
  ingredientId: string;
  status: LineStatus;
  quantity: number | null;        // required quantity for the household in `unit`; null for staples
  unit: PriceUnit | null;         // null for staples
  unitPriceSAR: number | null;    // null for staples
  costSAR: number;                // UNROUNDED quantity x unitPrice; 0 for staples. For 'have' lines it is what it WOULD cost (used only for fullCostSAR)
}

// Everything needed to price a recipe for one household.
export interface CostContext {
  adults: number;
  children: number;
  onHand: ReadonlySet<string>;    // ingredient ids the user has
  prices: PriceMap;
  staples?: readonly string[];    // default PANTRY_STAPLES
  childPortion?: number;          // default CHILD_PORTION
}

// The result for one recipe. All money values are UNROUNDED.
export interface RecipeCost {
  recipeId: string;
  multiplier: number;
  lines: CostLine[];              // same order as recipe.ingredients
  missingCostSAR: number;         // sum of costSAR where status === 'buy' (UNROUNDED)
  fullCostSAR: number;            // sum of costSAR of 'have' and 'buy' lines
}

/**
 * Applies rules 1 to 4 to every ingredient of a recipe.
 * Throws Error('Missing price for <id>') if a non-staple ingredient has no price (a data test makes this impossible, AC-C6).
 * Example: 200 g rice per adult, 2 adults + 2 children, rice 8 SAR/kg, nothing on hand
 *   -> line quantity 0.6 kg, costSAR 4.8, missingCostSAR 4.8, fullCostSAR 4.8.
 */
export function calculateRecipeCost(recipe: Recipe, ctx: CostContext): RecipeCost {
  const multiplier = getPortionMultiplier(ctx.adults, ctx.children, ctx.childPortion);
  const lines: CostLine[] = [];
  let missingCostSAR = 0;
  let fullCostSAR = 0;

  for (const item of recipe.ingredients) {
    // Rule 4: staples are skipped before we even look at prices or "on hand".
    if (isStaple(item.ingredientId, ctx.staples)) {
      lines.push({ ingredientId: item.ingredientId, status: 'staple', quantity: null, unit: null, unitPriceSAR: null, costSAR: 0 });
      continue;
    }
    const price = ctx.prices[item.ingredientId];
    if (!price) {
      throw new Error(`Missing price for ${item.ingredientId}`);
    }
    // Rule 1 then unit conversion: multiply first so grams stay whole numbers (200 x 3 = 600), then convert.
    const quantity = convertQuantity(item.quantityPerAdult * multiplier, item.unit, price.unit);
    // Rule 2: proportional cost, no rounding.
    const costSAR = quantity * price.priceSAR;
    // Rule 3: on-hand items are worth 0 to the budget but still count in the full cost.
    const status: LineStatus = ctx.onHand.has(item.ingredientId) ? 'have' : 'buy';
    if (status === 'buy') missingCostSAR += costSAR;
    fullCostSAR += costSAR;
    lines.push({ ingredientId: item.ingredientId, status, quantity, unit: price.unit, unitPriceSAR: price.priceSAR, costSAR });
  }

  return { recipeId: recipe.id, multiplier, lines, missingCostSAR, fullCostSAR };
}

/**
 * Rule 3: does the missing cost fit the budget? Equal passes (AC-7.5). COST_EPSILON absorbs float noise.
 * Example: isWithinBudget(40, 50) -> true; isWithinBudget(40, 30) -> false; isWithinBudget(50, 50) -> true.
 */
export function isWithinBudget(missingCostSAR: number, budget: number): boolean {
  return missingCostSAR <= budget + COST_EPSILON;
}

/**
 * Rule 5, cards: nearest whole SAR. Display only.
 * Example: roundSar(4.8) -> 5; roundSar(4.4) -> 4.
 */
export function roundSar(value: number): number {
  return Math.round(value);
}

/**
 * Rule 5, detail rows: 2 decimals. Display only.
 * Example: roundRowSar(4.8000000000001) -> 4.8.
 */
export function roundRowSar(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
