/**
 * FILE: src/logic/filter.ts
 * PURPOSE: Decides which recipes the user sees: meal type, equipment, allergens and budget, then sorts them.
 * USED BY: useResults hook (results screen).
 */
import type { AllergenTagId, EquipmentId, Lang, MealType, PriceMap, Recipe } from '@/data/types';
import { calculateRecipeCost, COST_EPSILON, isWithinBudget } from './cost';
import type { RecipeCost } from './cost';

// Everything the user chose in the wizard.
export interface Filters {
  mealTypes: readonly MealType[];
  adults: number;
  children: number;
  onHand: readonly string[];
  equipment: readonly EquipmentId[];
  excludedTags: readonly AllergenTagId[];
  budget: number;
}

// One recipe that passed all filters, with its calculated cost.
export interface ResultItem { recipe: Recipe; cost: RecipeCost }

/**
 * Meal type, equipment and allergen rules only (no cost).
 * Meal: at least one shared type. Equipment: EVERY required item is selected (no requirement always passes).
 * Allergen: reject if the recipe contains ANY excluded tag, even when the user has that ingredient on hand (AC-6.2, AC-6.3).
 * Example: an oven recipe with equipment ['oven'] fails when the user selected only ['pot'].
 */
export function passesNonCostFilters(recipe: Recipe, f: Filters): boolean {
  const mealOk = recipe.mealTypes.some((m) => f.mealTypes.includes(m));
  if (!mealOk) return false;
  const equipmentOk = recipe.equipment.every((e) => f.equipment.includes(e));
  if (!equipmentOk) return false;
  return !recipe.allergens.some((tag) => f.excludedTags.includes(tag));
}

/**
 * All filters plus the budget (missing cost <= budget), sorted by missing cost ascending, then by name in the chosen language.
 * Example: two recipes with missing cost 10 and 5 come back as [5, 10]; equal costs are ordered by name.
 */
export function findMatchingRecipes(recipes: readonly Recipe[], prices: PriceMap, f: Filters, lang: Lang): ResultItem[] {
  const onHand = new Set(f.onHand);
  const items: ResultItem[] = [];
  for (const recipe of recipes) {
    if (!passesNonCostFilters(recipe, f)) continue;
    const cost = calculateRecipeCost(recipe, { adults: f.adults, children: f.children, onHand, prices });
    if (isWithinBudget(cost.missingCostSAR, f.budget)) items.push({ recipe, cost });
  }
  items.sort((a, b) => {
    // Costs within COST_EPSILON are equal (same tolerance as isWithinBudget), so float noise
    // cannot beat the name tie-break (AC-8.3). Real cost gaps (>= 1 halala) are far above 1e-9,
    // so this is a valid total order for any realistic data.
    const diff = a.cost.missingCostSAR - b.cost.missingCostSAR;
    if (Math.abs(diff) > COST_EPSILON) return diff;
    return (a.recipe.name[lang] ?? a.recipe.name.en).localeCompare(b.recipe.name[lang] ?? b.recipe.name.en, lang);
  });
  return items;
}

/** The allergen tags of a meal that the user chose to exclude. Used where a meal is shown without being filtered. */
export function excludedIn<T extends string>(allergens: readonly T[], excludedTags: readonly string[]): T[] {
  return allergens.filter((tag) => excludedTags.includes(tag));
}
