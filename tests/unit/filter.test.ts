import { describe, expect, it } from 'vitest';
import { findMatchingRecipes, passesNonCostFilters } from '@/logic/filter';
import type { Filters } from '@/logic/filter';
import { EQUIPMENT_IDS, MEAL_TYPES } from '@/data/types';
import {
  AIR_FRIED_NUTS,
  BAKED_CHEESE,
  CHICKEN_STEW,
  FIXTURE_RECIPES,
  FISH_TWO_TOOLS,
  makeRecipe,
  OMELETTE,
  RICE_DISH,
  RICE_PUDDING,
} from '../fixtures/recipes';
import { FIXTURE_PRICES } from '../fixtures/prices';

// Everything allowed, big budget: each test changes only what it checks.
const OPEN: Filters = {
  mealTypes: [...MEAL_TYPES],
  adults: 2,
  children: 0,
  onHand: [],
  equipment: [...EQUIPMENT_IDS],
  excludedTags: [],
  budget: 1000,
};

const ids = (items: { recipe: { id: string } }[]) => items.map((i) => i.recipe.id);

describe('passesNonCostFilters: equipment', () => {
  it('hides an oven recipe without the oven', () => {
    const f = { ...OPEN, equipment: ['pot', 'pan'] as Filters['equipment'] };
    expect(passesNonCostFilters(BAKED_CHEESE, f)).toBe(false);
    expect(passesNonCostFilters(BAKED_CHEESE, { ...f, equipment: ['oven'] })).toBe(true);
  });
  it('a no-equipment recipe is always present', () => {
    expect(passesNonCostFilters(RICE_DISH, { ...OPEN, equipment: [] })).toBe(true);
  });
  it('needs EVERY required item', () => {
    expect(passesNonCostFilters(FISH_TWO_TOOLS, { ...OPEN, equipment: ['oven'] })).toBe(false);
    expect(passesNonCostFilters(FISH_TWO_TOOLS, { ...OPEN, equipment: ['airFryer'] })).toBe(false);
    expect(passesNonCostFilters(FISH_TWO_TOOLS, { ...OPEN, equipment: ['oven', 'airFryer'] })).toBe(true);
  });
});

describe('passesNonCostFilters: meal types', () => {
  it('needs at least one shared meal type', () => {
    const f = { ...OPEN, mealTypes: ['breakfast'] as Filters['mealTypes'] };
    expect(passesNonCostFilters(OMELETTE, f)).toBe(true);
    expect(passesNonCostFilters(RICE_DISH, f)).toBe(false);
    expect(passesNonCostFilters(RICE_DISH, { ...OPEN, mealTypes: ['breakfast', 'dinner'] })).toBe(true);
    expect(passesNonCostFilters(RICE_DISH, { ...OPEN, mealTypes: [] })).toBe(false);
  });
});

describe('allergen exclusion (AC-6.2, AC-6.3)', () => {
  const allTags = [...new Set(FIXTURE_RECIPES.flatMap((r) => r.allergens))].sort();

  it('the fixtures cover several tags', () => {
    expect(allTags.length).toBeGreaterThanOrEqual(6);
  });

  it.each(allTags)('tag %s alone: no returned recipe contains it, whatever is on hand', (tag) => {
    const everything = FIXTURE_RECIPES.flatMap((r) => r.ingredients.map((i) => i.ingredientId));
    for (const onHand of [[], everything]) {
      const items = findMatchingRecipes(FIXTURE_RECIPES, FIXTURE_PRICES, { ...OPEN, onHand, excludedTags: [tag] }, 'en');
      expect(items.every((i) => !i.recipe.allergens.includes(tag))).toBe(true);
      // and the filter removed exactly the recipes carrying the tag
      expect(items.length).toBe(FIXTURE_RECIPES.filter((r) => !r.allergens.includes(tag)).length);
    }
  });

  it('every combination of tags returns zero recipes with any selected tag', () => {
    const n = allTags.length;
    for (let mask = 0; mask < 1 << n; mask++) {
      const excluded = allTags.filter((_, i) => (mask >> i) & 1);
      const items = findMatchingRecipes(FIXTURE_RECIPES, FIXTURE_PRICES, { ...OPEN, excludedTags: excluded }, 'en');
      for (const item of items) {
        expect(item.recipe.allergens.some((t) => excluded.includes(t))).toBe(false);
      }
    }
  });

  it('excluding every tag leaves only recipes without allergens', () => {
    const items = findMatchingRecipes(FIXTURE_RECIPES, FIXTURE_PRICES, { ...OPEN, excludedTags: allTags }, 'en');
    expect(ids(items)).toEqual(['rice-dish']);
  });

  it('on-hand does not rescue an excluded recipe', () => {
    const items = findMatchingRecipes([CHICKEN_STEW], FIXTURE_PRICES, { ...OPEN, onHand: ['chicken'], excludedTags: ['chicken'] }, 'en');
    expect(items).toEqual([]);
  });
});

describe('findMatchingRecipes', () => {
  it('applies the budget to the MISSING cost only (equal passes)', () => {
    // rice dish for 2 adults: 400 g x 8 = 3.2 SAR missing
    const base = { ...OPEN, mealTypes: ['lunch'] as Filters['mealTypes'], equipment: [] };
    expect(ids(findMatchingRecipes([RICE_DISH], FIXTURE_PRICES, { ...base, budget: 3.2 }, 'en'))).toEqual(['rice-dish']);
    expect(findMatchingRecipes([RICE_DISH], FIXTURE_PRICES, { ...base, budget: 3 }, 'en')).toEqual([]);
    expect(ids(findMatchingRecipes([RICE_DISH], FIXTURE_PRICES, { ...base, budget: 0, onHand: ['rice'] }, 'en'))).toEqual(['rice-dish']);
  });

  it('sorts by missing cost ascending', () => {
    const items = findMatchingRecipes(FIXTURE_RECIPES, FIXTURE_PRICES, OPEN, 'en');
    const costs = items.map((i) => i.cost.missingCostSAR);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(items.length).toBe(FIXTURE_RECIPES.length);
  });

  it('sorts equal costs by localized name, in both languages', () => {
    const mk = (id: string, ar: string, en: string) =>
      makeRecipe(id, { ar, en, mealTypes: ['lunch'], ingredients: [{ ingredientId: 'rice', quantityPerAdult: 100, unit: 'g' }] });
    // English order: Apple, Banana. Arabic order: ألف (alef) before باء (ba) -> reversed ids on purpose.
    const a = mk('a', 'ب', 'Apple');
    const b = mk('b', 'أ', 'Banana');
    expect(ids(findMatchingRecipes([b, a], FIXTURE_PRICES, OPEN, 'en'))).toEqual(['a', 'b']);
    expect(ids(findMatchingRecipes([a, b], FIXTURE_PRICES, OPEN, 'ar'))).toEqual(['b', 'a']);
  });

  it('treats costs that differ only by float noise as equal, so the name decides', () => {
    // Same real cost reached two ways; float noise may differ by ~1e-12.
    const noisy = makeRecipe('z-noisy', {
      en: 'Aaa', mealTypes: ['lunch'],
      ingredients: [
        { ingredientId: 'rice', quantityPerAdult: 100, unit: 'g' },
        { ingredientId: 'rice', quantityPerAdult: 200, unit: 'g' },
      ],
    });
    const clean = makeRecipe('a-clean', {
      en: 'Bbb', mealTypes: ['lunch'],
      ingredients: [{ ingredientId: 'rice', quantityPerAdult: 300, unit: 'g' }],
    });
    const items = findMatchingRecipes([noisy, clean], FIXTURE_PRICES, OPEN, 'en');
    const [c1, c2] = items.map((i) => i.cost.missingCostSAR);
    const gap = Math.abs((c1 ?? 0) - (c2 ?? 0));
    expect(gap).toBeLessThan(1e-9);
    expect(ids(findMatchingRecipes([clean, noisy], FIXTURE_PRICES, OPEN, 'en'))).toEqual(['z-noisy', 'a-clean']);
    expect(ids(findMatchingRecipes([noisy, clean], FIXTURE_PRICES, OPEN, 'en'))).toEqual(['z-noisy', 'a-clean']);
  });

  it('cost goes before name when sorting', () => {
    const cheap = makeRecipe('z', { en: 'Zed', mealTypes: ['lunch'], ingredients: [{ ingredientId: 'rice', quantityPerAdult: 10, unit: 'g' }] });
    const dear = makeRecipe('a', { en: 'Aaa', mealTypes: ['lunch'], ingredients: [{ ingredientId: 'rice', quantityPerAdult: 500, unit: 'g' }] });
    expect(ids(findMatchingRecipes([dear, cheap], FIXTURE_PRICES, OPEN, 'en'))).toEqual(['z', 'a']);
  });

  it('combines meal type, equipment and budget', () => {
    const f: Filters = { ...OPEN, mealTypes: ['snack'], equipment: ['airFryer'], budget: 1000 };
    expect(ids(findMatchingRecipes(FIXTURE_RECIPES, FIXTURE_PRICES, f, 'en')).sort()).toEqual([AIR_FRIED_NUTS.id, RICE_PUDDING.id].sort());
  });
});
