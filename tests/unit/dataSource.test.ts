import { describe, it, expect, vi } from 'vitest';
import { PANTRY_STAPLES } from '@/config/config';
import {
  getRecipes, getIngredients, getPrices, getPricesLastUpdated, getEquipment, getAllergenTags, loadAllData,
} from '@/data/dataSource';

describe('dataSource', () => {
  it('returns non-empty arrays', async () => {
    for (const list of [await getRecipes(), await getIngredients(), await getEquipment(), await getAllergenTags()]) {
      expect(Array.isArray(list)).toBe(true);
      expect(list.length).toBeGreaterThan(0);
    }
  });

  it('marks exactly the pantry staples as staples', async () => {
    const ingredients = await getIngredients();
    for (const staple of PANTRY_STAPLES) {
      expect(ingredients.find((i) => i.id === staple)?.isStaple).toBe(true);
    }
    for (const i of ingredients.filter((x) => !(PANTRY_STAPLES as readonly string[]).includes(x.id))) {
      expect(i.isStaple).toBe(false);
    }
  });

  it('flattens prices with ingredientId, needs_review, and no staple prices', async () => {
    const prices = await getPrices();
    const keys = Object.keys(prices);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(prices[key]?.ingredientId).toBe(key);
      expect(typeof prices[key]?.needs_review).toBe('boolean');
    }
    expect(keys.some((k) => prices[k]?.needs_review === true)).toBe(true);
    for (const staple of PANTRY_STAPLES) expect(prices[staple]).toBeUndefined();
  });

  it('returns a YYYY-MM-DD prices date', async () => {
    expect(await getPricesLastUpdated()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('loadAllData returns all six parts and the same promise on a second call', async () => {
    const p1 = loadAllData();
    expect(loadAllData()).toBe(p1);
    const data = await p1;
    expect(Object.keys(data).sort()).toEqual(
      ['allergenTags', 'equipment', 'ingredients', 'prices', 'pricesLastUpdated', 'recipes'],
    );
    expect(data.recipes.some((r) => r.id === 'mujaddara')).toBe(true);
    expect(data.equipment).toHaveLength(5);
  });

  it('a rejected load is not cached and can be retried', async () => {
    // Start from a fresh copy of dataSource.ts so its memo() cache is empty.
    vi.resetModules();
    let calls = 0;
    // Fake recipes.json: the first time the code reads "default" it throws (a failed load), later it works.
    vi.doMock('@/data/json/recipes.json', () => ({
      get default() {
        calls += 1;
        if (calls === 1) throw new Error('load failed');
        return [{ id: 'fake-recipe' }];
      },
    }));
    try {
      const fresh = await import('@/data/dataSource');
      await expect(fresh.getRecipes()).rejects.toThrow('load failed'); // first call fails
      const data = await fresh.getRecipes(); // second call must try again, not reuse the failure
      expect(data).toEqual([{ id: 'fake-recipe' }]);
      expect(calls).toBe(2);
      expect(fresh.getRecipes()).toBe(fresh.getRecipes()); // and the success is cached now
    } finally {
      vi.doUnmock('@/data/json/recipes.json');
      vi.resetModules();
    }
  });

  it('every icon in the stub data is a non-empty string', async () => {
    const d = await loadAllData();
    const icons = [...d.recipes, ...d.ingredients, ...d.equipment, ...d.allergenTags].map((x) => x.icon);
    for (const icon of icons) {
      expect(typeof icon).toBe('string');
      expect(icon.length).toBeGreaterThan(0);
    }
  });
});
