/**
 * FILE: tests/unit/data.test.ts
 * PURPOSE: Runs validateData on the REAL JSON files in src/data/json and checks the SPEC numbers
 *          (recipe count, meal types, no-equipment recipes, sample prices, names, allergen unions).
 * USED BY: `npx vitest run tests/unit/data.test.ts` (task T-15).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PANTRY_STAPLES } from '@/config/config';
import { MEAL_TYPES } from '@/data/types';
import { SVG_GLYPH_NAMES } from '@/data/glyphNames';
import { validateData } from '../../scripts/validate-data';

const DIR = resolve(__dirname, '../../src/data/json');
const load = (name: string): unknown => JSON.parse(readFileSync(resolve(DIR, name), 'utf8'));

interface Rec {
  id: string;
  name: { ar: string; en: string };
  mealTypes: string[];
  equipment: string[];
  allergens: string[];
  ingredients: { ingredientId: string }[];
}
interface Ingr {
  id: string;
  tags: string[];
}

const recipes = load('recipes.json') as Rec[];
const ingredients = load('ingredients.json') as Ingr[];
const prices = load('prices.json') as { isSample: boolean; prices: Record<string, { general: { needs_review: boolean } }> };
const input = {
  recipes,
  ingredients,
  prices,
  equipment: load('equipment.json'),
  allergens: load('allergens.json'),
  svgGlyphNames: SVG_GLYPH_NAMES,
  staples: PANTRY_STAPLES,
};

describe('real data files', () => {
  it('pass validateData with zero errors', () => {
    const { errors, warnings } = validateData(input);
    // Warnings are printed so a data author sees them (they never fail the test).
    if (warnings.length > 0) console.warn(warnings.join('\n'));
    expect(errors).toEqual([]);
  });

  it('has 30 to 40 recipes', () => {
    expect(recipes.length).toBeGreaterThanOrEqual(30);
    expect(recipes.length).toBeLessThanOrEqual(40);
  });

  it.each(MEAL_TYPES)('has at least 5 recipes for %s', (meal) => {
    expect(recipes.filter((r) => r.mealTypes.includes(meal)).length).toBeGreaterThanOrEqual(5);
  });

  it('has at least 5 recipes that need no equipment', () => {
    expect(recipes.filter((r) => r.equipment.length === 0).length).toBeGreaterThanOrEqual(5);
  });

  it('keeps the required recipe ids', () => {
    const ids = recipes.map((r) => r.id);
    for (const id of ['chicken-kabsa', 'mujaddara', 'shakshuka']) expect(ids).toContain(id);
  });

  it('keeps at least one needs_review: true price while isSample is true', () => {
    const entries = Object.values(prices.prices);
    expect(prices.isSample).toBe(true);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.some((e) => e.general.needs_review === true)).toBe(true);
  });

  it('gives every recipe a non-empty Arabic and English name', () => {
    expect(recipes.length).toBeGreaterThan(0);
    for (const r of recipes) {
      expect(r.name.ar.trim(), r.id).not.toBe('');
      expect(r.name.en.trim(), r.id).not.toBe('');
    }
  });

  it('makes every recipe allergens list equal the union of its ingredient tags (AC-6.4)', () => {
    const tags = new Map(ingredients.map((i) => [i.id, i.tags]));
    for (const r of recipes) {
      const union = new Set(r.ingredients.flatMap((i) => tags.get(i.ingredientId) ?? []));
      expect([...new Set(r.allergens)].sort(), r.id).toEqual([...union].sort());
    }
  });

  it('keeps the data behind the pinned seed scenarios', () => {
    const tags = (r: Rec) => r.allergens;
    // light-meals: breakfast/snack, no equipment, no gluten or eggs must still leave several recipes.
    const light = recipes.filter(
      (r) =>
        r.mealTypes.some((m) => m === 'breakfast' || m === 'snack') &&
        r.equipment.length === 0 &&
        !tags(r).some((a) => a === 'gluten' || a === 'eggs'),
    );
    expect(light.length).toBeGreaterThanOrEqual(3);
    // family-allergy needs an air fryer, oven and microwave recipe to exist at all.
    for (const e of ['airFryer', 'oven', 'microwave', 'pot', 'pan']) {
      expect(recipes.some((r) => r.equipment.includes(e)), e).toBe(true);
    }
  });
});
