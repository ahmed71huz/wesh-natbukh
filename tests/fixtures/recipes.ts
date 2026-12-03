/**
 * FILE: tests/fixtures/recipes.ts
 * PURPOSE: Small hand-made recipes covering equipment, meal types and allergen tags, for the logic unit tests.
 * USED BY: cost and filter tests.
 */
import type { EquipmentId, MealType, Recipe, RecipeIngredient } from '@/data/types';

// Builds a recipe with the boring fields filled in, so each fixture shows only what matters.
export function makeRecipe(
  id: string,
  opts: {
    ar?: string;
    en?: string;
    mealTypes: MealType[];
    equipment?: EquipmentId[];
    allergens?: string[];
    ingredients: RecipeIngredient[];
  },
): Recipe {
  return {
    id,
    name: { ar: opts.ar ?? id, en: opts.en ?? id },
    mealTypes: opts.mealTypes,
    equipment: opts.equipment ?? [],
    allergens: opts.allergens ?? [],
    ingredients: opts.ingredients,
    steps: { ar: ['a', 'b', 'c'], en: ['a', 'b', 'c'] },
    icon: 'plate',
  };
}

// 200 g rice per adult, no equipment, no allergens. Salt is a staple (never priced).
export const RICE_DISH = makeRecipe('rice-dish', {
  en: 'Rice dish',
  ar: 'طبق أرز',
  mealTypes: ['lunch', 'dinner'],
  ingredients: [
    { ingredientId: 'rice', quantityPerAdult: 200, unit: 'g' },
    { ingredientId: 'salt', quantityPerAdult: 5, unit: 'g' },
  ],
});

// 0.3 kg chicken per adult, needs a pot.
export const CHICKEN_STEW = makeRecipe('chicken-stew', {
  en: 'Chicken stew',
  ar: 'يخنة دجاج',
  mealTypes: ['dinner'],
  equipment: ['pot'],
  allergens: ['chicken'],
  ingredients: [{ ingredientId: 'chicken', quantityPerAdult: 0.3, unit: 'kg' }],
});

// Needs the oven. Dairy and eggs.
export const BAKED_CHEESE = makeRecipe('baked-cheese', {
  en: 'Baked milk bake',
  ar: 'فرن الحليب',
  mealTypes: ['lunch'],
  equipment: ['oven'],
  allergens: ['dairy', 'eggs'],
  ingredients: [
    { ingredientId: 'milk', quantityPerAdult: 200, unit: 'ml' },
    { ingredientId: 'eggs', quantityPerAdult: 1, unit: 'piece' },
  ],
});

// Needs the air fryer. Nuts.
export const AIR_FRIED_NUTS = makeRecipe('air-fried-nuts', {
  en: 'Air fried nuts',
  ar: 'مكسرات مقلية',
  mealTypes: ['snack'],
  equipment: ['airFryer'],
  allergens: ['nuts'],
  ingredients: [{ ingredientId: 'nuts', quantityPerAdult: 50, unit: 'g' }],
});

// Needs BOTH oven and air fryer. Fish and sesame.
export const FISH_TWO_TOOLS = makeRecipe('fish-two-tools', {
  en: 'Fish two tools',
  ar: 'سمك بأداتين',
  mealTypes: ['dinner', 'lunch'],
  equipment: ['oven', 'airFryer'],
  allergens: ['fish', 'sesame'],
  ingredients: [{ ingredientId: 'fish', quantityPerAdult: 100, unit: 'g' }],
});

// Pan only. Eggs. Oil is a staple.
export const OMELETTE = makeRecipe('omelette', {
  en: 'Omelette',
  ar: 'عجة',
  mealTypes: ['breakfast'],
  equipment: ['pan'],
  allergens: ['eggs'],
  ingredients: [
    { ingredientId: 'eggs', quantityPerAdult: 2, unit: 'piece' },
    { ingredientId: 'oil', quantityPerAdult: 10, unit: 'ml' },
  ],
});

// No equipment. Dairy.
export const RICE_PUDDING = makeRecipe('rice-pudding', {
  en: 'Rice pudding',
  ar: 'مهلبية الأرز',
  mealTypes: ['snack', 'lunch'],
  allergens: ['dairy'],
  ingredients: [
    { ingredientId: 'rice', quantityPerAdult: 100, unit: 'g' },
    { ingredientId: 'milk', quantityPerAdult: 250, unit: 'ml' },
  ],
});

export const FIXTURE_RECIPES: Recipe[] = [
  RICE_DISH,
  CHICKEN_STEW,
  BAKED_CHEESE,
  AIR_FRIED_NUTS,
  FISH_TWO_TOOLS,
  OMELETTE,
  RICE_PUDDING,
];
