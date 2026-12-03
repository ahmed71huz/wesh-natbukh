/**
 * FILE: tests/e2e/helpers/expected.ts
 * PURPOSE: A deliberately naive, INDEPENDENT re-implementation of the filter and cost rules, used to compute the
 *          expected recipe lists for the e2e scenarios. It reads the JSON files with `fs` and imports nothing from
 *          src/logic, so a bug in the app logic cannot hide behind the same bug in the test.
 * USED BY: the e2e specs and the one-off script that produced fixtures/scenarios.json.
 *
 * Rules (ARCHITECTURE 5.1 and 5.2), written out again here on purpose:
 * - multiplier = adults + children * 0.5
 * - staples (salt, pepper, oil, water) cost nothing and are never priced
 * - ingredients on hand cost nothing; the rest cost quantity x multiplier (converted to the price unit) x price
 * - a recipe passes when it shares a meal type, needs only selected equipment, has no excluded allergen tag,
 *   and its missing cost is <= budget
 * - order: missing cost ascending, then name in the language (localeCompare)
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const JSON_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../src/data/json');

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(resolve(JSON_DIR, name), 'utf8'));
}

export interface RawRecipe {
  id: string;
  name: { ar: string; en: string };
  mealTypes: string[];
  equipment: string[];
  allergens: string[];
  ingredients: { ingredientId: string; quantityPerAdult: number; unit: string }[];
}
export interface RawTag { id: string; name: { ar: string; en: string } }
export interface RawIngredient { id: string; name: { ar: string; en: string }; unit: string; category: string; tags: string[] }

export const recipes = readJson('recipes.json') as RawRecipe[];
export const allergenTags = readJson('allergens.json') as RawTag[];
export const ingredients = readJson('ingredients.json') as RawIngredient[];
const priceFile = readJson('prices.json') as {
  lastUpdated: string;
  prices: Record<string, { general: { priceSAR: number; needs_review: boolean } }>;
};
export const pricesLastUpdated = priceFile.lastUpdated;
/** True while at least one price is still a sample (the results screen must then show the sample notice). */
export const anyNeedsReview = Object.values(priceFile.prices).some((e) => e.general.needs_review);

const STAPLES = ['salt', 'pepper', 'oil', 'water'];

export interface Choices {
  meals: string[];
  adults: number;
  children: number;
  onHand: string[];
  equipment: string[];
  excluded: string[];
  budget: number;
  lang?: 'ar' | 'en';
}

export const SEED_CHOICES: Record<string, Choices> = {
  'lunch-basic': { meals: ['lunch'], adults: 2, children: 0, onHand: [], equipment: ['pot', 'pan'], excluded: [], budget: 100, lang: 'ar' },
  'light-meals': { meals: ['breakfast', 'snack'], adults: 1, children: 0, onHand: [], equipment: [], excluded: ['gluten', 'eggs'], budget: 50, lang: 'ar' },
  'family-allergy': {
    meals: ['breakfast', 'lunch', 'dinner', 'snack'], adults: 2, children: 2, onHand: [],
    equipment: ['airFryer', 'oven', 'microwave', 'pot', 'pan'], excluded: ['dairy', 'nuts'], budget: 300, lang: 'ar',
  },
  empty: { meals: ['breakfast', 'lunch', 'dinner', 'snack'], adults: 6, children: 0, onHand: [], equipment: [], excluded: [], budget: 20, lang: 'ar' },
};

/** Missing cost in SAR (unrounded) of one recipe for the given household and pantry. */
export function missingCost(recipe: RawRecipe, c: Pick<Choices, 'adults' | 'children' | 'onHand'>): number {
  const multiplier = c.adults + c.children * 0.5;
  let total = 0;
  for (const line of recipe.ingredients) {
    if (STAPLES.includes(line.ingredientId)) continue;
    if (c.onHand.includes(line.ingredientId)) continue;
    const price = priceFile.prices[line.ingredientId]?.general.priceSAR;
    if (price === undefined) throw new Error(`no price for ${line.ingredientId}`);
    const inBase = line.unit === 'g' || line.unit === 'ml' ? line.quantityPerAdult / 1000 : line.quantityPerAdult;
    total += inBase * multiplier * price;
  }
  return total;
}

/** Ordered list of recipe ids a user with these choices should see. */
export function expectedRecipeIds(c: Choices): string[] {
  const lang = c.lang ?? 'ar';
  const rows: { id: string; cost: number; name: string }[] = [];
  for (const r of recipes) {
    if (!r.mealTypes.some((m) => c.meals.includes(m))) continue;
    if (!r.equipment.every((e) => c.equipment.includes(e))) continue;
    if (r.allergens.some((a) => c.excluded.includes(a))) continue;
    const cost = missingCost(r, c);
    if (cost > c.budget + 1e-9) continue;
    rows.push({ id: r.id, cost, name: r.name[lang] });
  }
  rows.sort((a, b) => (Math.abs(a.cost - b.cost) > 1e-9 ? a.cost - b.cost : a.name.localeCompare(b.name, lang)));
  return rows.map((x) => x.id);
}

/** Missing cost lookup by recipe id, for tests that check card/detail numbers. */
export function missingCostById(id: string, c: Pick<Choices, 'adults' | 'children' | 'onHand'>): number {
  const r = recipes.find((x) => x.id === id);
  if (!r) throw new Error(`unknown recipe ${id}`);
  return missingCost(r, c);
}
