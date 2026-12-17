/**
 * FILE: src/data/types.ts
 * PURPOSE: The shared TypeScript types and fixed id lists that describe the data of the app (recipes, ingredients, prices...).
 * USED BY: dataSource, logic, i18n, screens, components, validate-data script, tests.
 */

// The languages of the site.
export type Lang = 'ar' | 'en' | 'fil';
// A piece of text in every language. "fil" is optional so small test data stays short; languages.test.ts requires it
// in the real data, and the screen falls back to English without it.
export interface LocalizedText { ar: string; en: string; fil?: string }

// The four meal types a user can pick. "as const" keeps the exact values as a type.
export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

// Kitchen equipment the user can say they have.
export const EQUIPMENT_IDS = ['airFryer', 'oven', 'microwave', 'pot', 'pan'] as const;
export type EquipmentId = (typeof EQUIPMENT_IDS)[number];

export const PRICE_UNITS = ['kg', 'piece', 'litre'] as const;      // units prices are stored in
export type PriceUnit = (typeof PRICE_UNITS)[number];
export const RECIPE_UNITS = ['g', 'kg', 'ml', 'litre', 'piece'] as const; // units recipes may use
export type RecipeUnit = (typeof RECIPE_UNITS)[number];

// Groups used to organise the ingredient grid.
export const INGREDIENT_CATEGORIES = [
  'vegetables', 'fruit', 'canned', 'bakery', 'meat', 'seafood', 'dairy-eggs', 'grains-bread',
  'legumes', 'nuts-seeds', 'spices-sauces', 'pantry', 'other',
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export type AllergenTagId = string;     // ids come from allergens.json (e.g. 'dairy', 'chicken')

export interface AllergenTag { id: AllergenTagId; name: LocalizedText; icon: string }
export interface Equipment   { id: EquipmentId; name: LocalizedText; icon: string }

// An ingredient exactly as written in ingredients.json.
export interface RawIngredient {
  id: string;                  // kebab-case, e.g. 'chicken-breast'
  name: LocalizedText;
  unit: PriceUnit;             // the unit its price is quoted in
  icon: string;                // emoji string, or 'svg:<name>' (see ARCHITECTURE 4.4)
  category: IngredientCategory;
  tags: AllergenTagId[];       // allergen/dislike tags this ingredient carries
}
export interface Ingredient extends RawIngredient { isStaple: boolean } // derived from PANTRY_STAPLES in dataSource

// One line of a recipe: how much of one ingredient ONE adult needs.
export interface RecipeIngredient {
  ingredientId: string;
  quantityPerAdult: number;    // for ONE adult, > 0
  unit: RecipeUnit;            // must be dimension-compatible with the ingredient's unit
}
export interface Recipe {
  id: string;                  // kebab-case
  name: LocalizedText;
  mealTypes: MealType[];       // >= 1
  equipment: EquipmentId[];    // may be empty
  allergens: AllergenTagId[];  // MUST equal the union of the tags of its ingredients
  ingredients: RecipeIngredient[];
  steps: { ar: string[]; en: string[]; fil?: string[] }; // 3-6 each, same length
  icon: string;
}

// The price of one ingredient.
export interface PriceEntry {
  ingredientId: string;
  unit: PriceUnit;
  priceSAR: number;            // > 0, per unit
  needs_review: boolean;       // true while it is a sample price
}
export type PriceMap = Readonly<Record<string, PriceEntry>>; // key = ingredientId

// Everything the app loads at start, bundled together.
export interface AppData {
  recipes: Recipe[];
  ingredients: Ingredient[];
  prices: PriceMap;
  pricesLastUpdated: string;   // 'YYYY-MM-DD'
  equipment: Equipment[];
  allergenTags: AllergenTag[];
}
