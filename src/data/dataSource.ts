/**
 * FILE: src/data/dataSource.ts
 * PURPOSE: The ONLY place where the app reads its data (recipes, ingredients, prices, equipment, allergen tags).
 *          Today the data comes from the JSON files in src/data/json/.
 *          To add a backend later, change only this file: keep the exported functions and their return types
 *          the same, and fetch from your server instead of importing the JSON. Nothing else in the app needs to change.
 * USED BY: the data context (app), validate-data script, tests. No other file may import ./json/*.
 */
import { PANTRY_STAPLES } from '@/config/config';
import type {
  AllergenTag, AppData, Equipment, Ingredient, PriceEntry, PriceMap, RawIngredient, Recipe,
} from '@/data/types';

// Shape of prices.json. A store price could later sit next to "general".
interface RawPricesFile {
  lastUpdated: string;
  prices: Record<string, { general: Omit<PriceEntry, 'ingredientId'> }>;
}

// Each loader returns the same promise on every call (memoised), but a failed load is forgotten so it can be retried.
function memo<T>(load: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | null = null;
  return () => {
    if (cached === null) {
      const p = load();
      cached = p;
      p.catch(() => {
        if (cached === p) cached = null;
      });
    }
    return cached;
  };
}

// JSON -> types cast happens only here: validate-data.ts guarantees the shape.
export const getRecipes = memo(async (): Promise<Recipe[]> => {
  const m = await import('./json/recipes.json');
  return m.default as unknown as Recipe[];
});

export const getIngredients = memo(async (): Promise<Ingredient[]> => {
  const m = await import('./json/ingredients.json');
  const raw = m.default as unknown as RawIngredient[];
  const staples: readonly string[] = PANTRY_STAPLES;
  return raw.map((i) => ({ ...i, isStaple: staples.includes(i.id) }));
});

const loadPricesFile = memo(async (): Promise<RawPricesFile> => {
  const m = await import('./json/prices.json');
  return m.default as unknown as RawPricesFile;
});

export const getPrices = memo(async (): Promise<PriceMap> => {
  const file = await loadPricesFile();
  const map: Record<string, PriceEntry> = {};
  for (const [ingredientId, entry] of Object.entries(file.prices)) {
    map[ingredientId] = { ...entry.general, ingredientId };
  }
  return map;
});

export const getPricesLastUpdated = memo(async (): Promise<string> => (await loadPricesFile()).lastUpdated);

export const getEquipment = memo(async (): Promise<Equipment[]> => {
  const m = await import('./json/equipment.json');
  return m.default as unknown as Equipment[];
});

export const getAllergenTags = memo(async (): Promise<AllergenTag[]> => {
  const m = await import('./json/allergens.json');
  return m.default as unknown as AllergenTag[];
});

export const loadAllData = memo(async (): Promise<AppData> => {
  const [recipes, ingredients, prices, pricesLastUpdated, equipment, allergenTags] = await Promise.all([
    getRecipes(), getIngredients(), getPrices(), getPricesLastUpdated(), getEquipment(), getAllergenTags(),
  ]);
  return { recipes, ingredients, prices, pricesLastUpdated, equipment, allergenTags };
});
