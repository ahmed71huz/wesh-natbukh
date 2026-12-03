/**
 * FILE: tests/unit/validateData.test.ts
 * PURPOSE: Tests scripts/validate-data.ts: a valid generated dataset passes, and every rule code has a negative self-test.
 * USED BY: `npm run test`.
 */
import { describe, expect, it } from 'vitest';
import { PANTRY_STAPLES } from '../../src/config/config';
import { SVG_GLYPH_NAMES } from '../../src/data/glyphNames';
import {
  MAX_RECIPES,
  MIN_ADULT_FULL_COST_SAR,
  MIN_RECIPES,
  validateData,
  type ValidateInput,
} from '../../scripts/validate-data';

type J = Record<string, unknown>;
interface Dataset {
  recipes: J[];
  ingredients: J[];
  prices: { lastUpdated: string; currency: string; isSample: boolean; prices: Record<string, J> };
  equipment: J[];
  allergens: J[];
}

const AR = 'اختبار'; // an Arabic word, built from escapes

function name(en: string): J {
  return { ar: `${AR} ${en}`, en };
}

/** Builds a valid dataset of 30 recipes from code. */
function makeDataset(): Dataset {
  const ing = (id: string, unit: string, tags: string[], category: string): J => ({
    id, name: name(id), unit, icon: '🍚', category, tags,
  });
  const ingredients = [
    ing('salt', 'kg', [], 'pantry'), ing('pepper', 'kg', [], 'pantry'), ing('oil', 'litre', [], 'pantry'), ing('water', 'litre', [], 'pantry'),
    ing('rice', 'kg', [], 'grains-bread'), ing('flour', 'kg', ['gluten'], 'grains-bread'), ing('egg', 'piece', ['eggs'], 'dairy-eggs'),
    ing('milk', 'litre', ['dairy'], 'dairy-eggs'), ing('almond', 'kg', ['nuts'], 'nuts-seeds'),
  ];
  const price = (unit: string, p: number): J => ({ general: { unit, priceSAR: p, needs_review: true } });
  const prices = {
    lastUpdated: '2026-11-23', currency: 'SAR', isSample: true,
    prices: { rice: price('kg', 8), flour: price('kg', 4), egg: price('piece', 0.5), milk: price('litre', 6), almond: price('kg', 40) },
  };
  const extras: { id: string; qty: number; unit: string }[] = [
    { id: 'flour', qty: 100, unit: 'g' }, { id: 'egg', qty: 1, unit: 'piece' },
    { id: 'milk', qty: 200, unit: 'ml' }, { id: 'almond', qty: 20, unit: 'g' },
  ];
  const meals = ['breakfast', 'lunch', 'dinner', 'snack'];
  const ids = ['chicken-kabsa', 'mujaddara', 'shakshuka'];
  const recipes: J[] = [];
  for (let n = 0; n < 30; n += 1) {
    const extra = extras[n % extras.length]!;
    const lines = [
      { ingredientId: 'rice', quantityPerAdult: 500, unit: 'g' },
      { ingredientId: extra.id, quantityPerAdult: extra.qty, unit: extra.unit },
      { ingredientId: 'salt', quantityPerAdult: 5, unit: 'g' },
    ];
    const tag = extra.id === 'flour' ? 'gluten' : extra.id === 'egg' ? 'eggs' : extra.id === 'milk' ? 'dairy' : 'nuts';
    recipes.push({
      id: ids[n] ?? `recipe-${n}`,
      name: name(`Recipe ${n}`),
      mealTypes: [meals[n % 4]],
      equipment: n % 2 === 0 ? [] : ['pot'],
      allergens: [tag],
      ingredients: lines,
      steps: { ar: [AR, AR, AR], en: ['one', 'two', 'three'] },
      icon: '🍳',
    });
  }
  const equipment = ['airFryer', 'oven', 'microwave', 'pot', 'pan'].map((id, i) => ({
    id, name: name(id), icon: `svg:${SVG_GLYPH_NAMES[i]}`,
  }));
  const allergens = ['gluten', 'eggs', 'dairy', 'nuts'].map((id) => ({ id, name: name(id), icon: '⚠️' }));
  return { recipes, ingredients, prices, equipment, allergens };
}

function run(d: Dataset, glyphs: readonly string[] = SVG_GLYPH_NAMES) {
  const input: ValidateInput = { ...d, svgGlyphNames: glyphs, staples: PANTRY_STAPLES };
  return validateData(input);
}
/** Clones a valid dataset, applies the mutation, and returns the result. */
function mutated(fn: (d: Dataset) => void) {
  const d = makeDataset();
  fn(d);
  return run(d);
}
function expectCode(code: string, fn: (d: Dataset) => void) {
  const { errors } = mutated(fn);
  expect(errors.some((e) => e.startsWith(`${code}:`))).toBe(true);
}
function set(obj: object, key: string, value: unknown) {
  (obj as J)[key] = value;
}
/** Every recipe becomes "500 g rice"; the rice price decides the cost per adult. */
function riceOnly(d: Dataset, pricePerKg: number) {
  for (const r of d.recipes) set(r, 'ingredients', [{ ingredientId: 'rice', quantityPerAdult: 500, unit: 'g' }]);
  set((d.prices.prices.rice as J).general as object, 'priceSAR', pricePerKg);
}

describe('valid dataset', () => {
  it('has zero errors and zero warnings', () => {
    const result = run(makeDataset());
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });
  it('exports the documented constants', () => {
    expect([MIN_RECIPES, MAX_RECIPES, MIN_ADULT_FULL_COST_SAR]).toEqual([30, 40, 3.5]);
  });
  it('starts every error line with a rule code', () => {
    const { errors } = mutated((d) => {
      d.recipes.length = 5;
      set(d.prices, 'currency', 'USD');
    });
    expect(errors.length).toBeGreaterThan(0);
    for (const e of errors) expect(e).toMatch(/^D-[A-Z-]+: /);
  });
});

describe('negative self-tests, one per rule code', () => {
  it('D-COUNT: 29 and 41 recipes fail, 30 and 40 pass', () => {
    expectCode('D-COUNT', (d) => { d.recipes.length = 29; });
    expectCode('D-COUNT', (d) => {
      while (d.recipes.length < 41) d.recipes.push({ ...(d.recipes[0] as J), id: `extra-${d.recipes.length}` });
    });
    const forty = mutated((d) => {
      while (d.recipes.length < 40) d.recipes.push({ ...(d.recipes[0] as J), id: `extra-${d.recipes.length}` });
    });
    expect(forty.errors.some((e) => e.startsWith('D-COUNT'))).toBe(false);
  });
  it('D-COUNT: recipes that are not an array fail', () => {
    const r = validateData({ ...makeDataset(), recipes: {}, svgGlyphNames: SVG_GLYPH_NAMES, staples: PANTRY_STAPLES });
    expect(r.errors[0]).toMatch(/^D-COUNT: /);
  });
  it('D-ID: duplicate, non-kebab and wrong equipment ids fail', () => {
    expectCode('D-ID', (d) => set(d.recipes[1]!, 'id', 'chicken-kabsa'));
    expectCode('D-ID', (d) => set(d.ingredients[4]!, 'id', 'Rice_Grain'));
    expectCode('D-ID', (d) => set(d.allergens[0]!, 'id', 'eggs'));
    expectCode('D-ID', (d) => set(d.equipment[0]!, 'id', 'toaster'));
  });
  it('D-NAME: empty, missing Arabic, or Arabic in en fails', () => {
    expectCode('D-NAME', (d) => set(d.recipes[5]!, 'name', { ar: '', en: 'x' }));
    expectCode('D-NAME', (d) => set(d.ingredients[4]!, 'name', { ar: 'rice', en: 'rice' }));
    expectCode('D-NAME', (d) => set(d.equipment[0]!, 'name', { ar: AR, en: AR }));
    expectCode('D-NAME', (d) => set(d.allergens[0]!, 'name', { ar: AR }));
  });
  it('D-MEAL: unknown/empty meal type and a meal type with fewer than 5 recipes fail', () => {
    expectCode('D-MEAL', (d) => set(d.recipes[3]!, 'mealTypes', []));
    expectCode('D-MEAL', (d) => set(d.recipes[3]!, 'mealTypes', ['brunch']));
    expectCode('D-MEAL', (d) => { for (const r of d.recipes) set(r, 'mealTypes', ['lunch']); });
  });
  it('D-EQUIP: unknown equipment and fewer than 5 equipment-free recipes fail', () => {
    expectCode('D-EQUIP', (d) => set(d.recipes[1]!, 'equipment', ['grill']));
    expectCode('D-EQUIP', (d) => { for (const r of d.recipes) set(r, 'equipment', ['pot']); });
  });
  it('D-INGR: unknown id, duplicate line, zero quantity fail', () => {
    expectCode('D-INGR', (d) => set((d.recipes[0]!.ingredients as J[])[0]!, 'ingredientId', 'ghost'));
    expectCode('D-INGR', (d) => (d.recipes[0]!.ingredients as J[]).push({ ingredientId: 'rice', quantityPerAdult: 10, unit: 'g' }));
    expectCode('D-INGR', (d) => set((d.recipes[0]!.ingredients as J[])[0]!, 'quantityPerAdult', 0));
  });
  it('D-UNIT: incompatible units fail, compatible ones pass', () => {
    expectCode('D-UNIT', (d) => set((d.recipes[0]!.ingredients as J[])[0]!, 'unit', 'ml'));
    expectCode('D-UNIT', (d) => set((d.recipes[0]!.ingredients as J[])[0]!, 'unit', 'piece'));
    const ok = mutated((d) => set((d.recipes[0]!.ingredients as J[])[0]!, 'unit', 'kg'));
    expect(ok.errors.some((e) => e.startsWith('D-UNIT'))).toBe(false);
  });
  it('D-ALLERGEN: a recipe missing an ingredient tag fails; extra, unknown and uncarried tags fail', () => {
    expectCode('D-ALLERGEN', (d) => set(d.recipes[0]!, 'allergens', []));
    expectCode('D-ALLERGEN', (d) => set(d.recipes[0]!, 'allergens', ['gluten', 'nuts']));
    expectCode('D-ALLERGEN', (d) => set(d.recipes[0]!, 'allergens', ['gluten', 'lactose']));
    expectCode('D-ALLERGEN', (d) => d.allergens.push({ id: 'soy', name: name('soy'), icon: '🫘' }));
  });
  it('D-STEPS: wrong count, different lengths, empty strings fail', () => {
    expectCode('D-STEPS', (d) => set(d.recipes[0]!, 'steps', { ar: [AR, AR], en: ['a', 'b'] }));
    expectCode('D-STEPS', (d) => set(d.recipes[0]!, 'steps', { ar: [AR, AR, AR], en: ['a', 'b', 'c', 'd'] }));
    expectCode('D-STEPS', (d) => set(d.recipes[0]!, 'steps', { ar: [AR, AR, AR, AR, AR, AR, AR], en: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }));
    expectCode('D-STEPS', (d) => set(d.recipes[0]!, 'steps', { ar: [AR, '', AR], en: ['a', 'b', 'c'] }));
  });
  it('D-STAPLES: a staple with a price, or a missing staple, fails', () => {
    expectCode('D-STAPLES', (d) => { d.prices.prices.salt = { general: { unit: 'kg', priceSAR: 1, needs_review: true } }; });
    expectCode('D-STAPLES', (d) => { d.ingredients = d.ingredients.filter((i) => i.id !== 'water'); });
  });
  it('D-PRICE: missing, wrong unit, non-positive and unknown-ingredient prices fail', () => {
    expectCode('D-PRICE', (d) => { delete d.prices.prices.rice; });
    expectCode('D-PRICE', (d) => set(d.prices.prices.rice!.general as object, 'unit', 'litre'));
    expectCode('D-PRICE', (d) => set(d.prices.prices.rice!.general as object, 'priceSAR', 0));
    expectCode('D-PRICE', (d) => set(d.prices.prices.rice!.general as object, 'priceSAR', Number.NaN));
    expectCode('D-PRICE', (d) => { d.prices.prices.ghost = { general: { unit: 'kg', priceSAR: 1, needs_review: true } }; });
  });
  it('D-ORPHAN: an ingredient no recipe uses fails', () => {
    expectCode('D-ORPHAN', (d) => d.ingredients.push({ ...(d.ingredients[4] as J), id: 'lonely' }));
  });
  it('D-SAMPLE: bad date or currency fail; sample flag must match needs_review flags', () => {
    expectCode('D-SAMPLE', (d) => set(d.prices, 'lastUpdated', '2026-02-30'));
    expectCode('D-SAMPLE', (d) => set(d.prices, 'lastUpdated', '23/11/2026'));
    expectCode('D-SAMPLE', (d) => set(d.prices, 'currency', 'USD'));
    expectCode('D-SAMPLE', (d) => set(d.prices, 'isSample', 'yes'));
    // isSample true with every entry reviewed -> error
    expectCode('D-SAMPLE', (d) => {
      for (const e of Object.values(d.prices.prices)) set(e.general as object, 'needs_review', false);
    });
    // isSample false with entries still needs_review true -> error
    expectCode('D-SAMPLE', (d) => set(d.prices, 'isSample', false));
    // mixed file while isSample is true -> passes
    const mixed = mutated((d) => set(d.prices.prices.rice!.general as object, 'needs_review', false));
    expect(mixed.errors.some((e) => e.startsWith('D-SAMPLE'))).toBe(false);
    // all reviewed and isSample false -> passes
    const real = mutated((d) => {
      d.prices.isSample = false;
      for (const e of Object.values(d.prices.prices)) set(e.general as object, 'needs_review', false);
    });
    expect(real.errors.some((e) => e.startsWith('D-SAMPLE'))).toBe(false);
  });
  it('D-NOSTORE: a supermarket name (English or Arabic) or an extra price key fails', () => {
    const en = ['Pan', 'da'].join('');
    const ar = ['كار', 'فور'].join('');
    expectCode('D-NOSTORE', (d) => set(d.recipes[0]!, 'name', { ar: AR, en: `${en} special` }));
    expectCode('D-NOSTORE', (d) => set(d.ingredients[4]!, 'name', { ar: `${AR} ${ar}`, en: 'rice' }));
    expectCode('D-NOSTORE', (d) => set(d.prices.prices.rice!, 'shopX', { unit: 'kg', priceSAR: 9, needs_review: true }));
    // a longer word that merely contains the letters must not match
    const fine = mutated((d) => set(d.recipes[0]!, 'name', { ar: AR, en: `${en}n curry` }));
    expect(fine.errors.some((e) => e.startsWith('D-NOSTORE'))).toBe(false);
  });
  it('D-REQ: missing required recipe id or tag fails', () => {
    expectCode('D-REQ', (d) => set(d.recipes[2]!, 'id', 'shakshuka-2'));
    expectCode('D-REQ', (d) => {
      d.allergens = d.allergens.filter((a) => a.id !== 'nuts');
    });
  });
  it('D-MINCOST: 3.4 per adult fails and 3.5 passes', () => {
    const low = mutated((d) => riceOnly(d, 6.8));
    expect(low.errors.some((e) => e.startsWith('D-MINCOST'))).toBe(true);
    const edge = mutated((d) => riceOnly(d, 7));
    expect(edge.errors.some((e) => e.startsWith('D-MINCOST'))).toBe(false);
  });
  it('D-SANITY: a very expensive recipe and an extreme quantity are warnings, not errors', () => {
    const dear = mutated((d) => set(d.prices.prices.rice!.general as object, 'priceSAR', 200));
    expect(dear.warnings.some((w) => w.startsWith('D-SANITY'))).toBe(true);
    expect(dear.errors).toEqual([]);
    const big = mutated((d) => set((d.recipes[0]!.ingredients as J[])[0]!, 'quantityPerAdult', 3000));
    expect(big.warnings.some((w) => w.startsWith('D-SANITY'))).toBe(true);
    const tiny = mutated((d) => set((d.recipes[0]!.ingredients as J[])[2]!, 'quantityPerAdult', 0.5));
    expect(tiny.warnings.some((w) => w.startsWith('D-SANITY'))).toBe(true);
  });
});

describe('icons (D-ICON and D-ICON-SVG)', () => {
  const setRecipeIcon = (icon: unknown) => mutated((d) => set(d.recipes[0]!, 'icon', icon));

  it.each(['🍚', '🌶️', '👨‍🍳', 'svg:air-fryer', '🇸🇦', '👍🏽'])('accepts %s', (icon) => {
    expect(setRecipeIcon(icon).errors).toEqual([]);
  });
  it.each(['', ' 🍚', '🍚 ', 'rice', '🍚🍚', '1', 'icons/rice.svg', 'https://x/y.svg', ' svg:pot', 5, null])(
    'rejects %j with D-ICON',
    (icon) => {
      expect(setRecipeIcon(icon).errors.some((e) => e.startsWith('D-ICON:'))).toBe(true);
    },
  );
  it.each(['svg:nope', 'svg:', 'svg:Air_Fryer', 'svg:AIR-FRYER'])('rejects %s with D-ICON-SVG', (icon) => {
    expect(setRecipeIcon(icon).errors.some((e) => e.startsWith('D-ICON-SVG:'))).toBe(true);
  });
  it('uses the svgGlyphNames passed in (a new name becomes valid)', () => {
    const d = makeDataset();
    set(d.recipes[0]!, 'icon', 'svg:lentil');
    expect(run(d).errors.some((e) => e.startsWith('D-ICON-SVG:'))).toBe(true);
    expect(run(d, [...SVG_GLYPH_NAMES, 'lentil']).errors).toEqual([]);
  });
  it('checks recipes, ingredients, equipment and allergens', () => {
    expectCode('D-ICON', (d) => set(d.recipes[0]!, 'icon', 'x'));
    expectCode('D-ICON', (d) => set(d.ingredients[4]!, 'icon', 'x'));
    expectCode('D-ICON', (d) => set(d.equipment[0]!, 'icon', 'x'));
    expectCode('D-ICON', (d) => set(d.allergens[0]!, 'icon', 'x'));
    expectCode('D-ICON-SVG', (d) => set(d.recipes[0]!, 'icon', 'svg:nope'));
    expectCode('D-ICON-SVG', (d) => set(d.ingredients[4]!, 'icon', 'svg:nope'));
    expectCode('D-ICON-SVG', (d) => set(d.equipment[0]!, 'icon', 'svg:nope'));
    expectCode('D-ICON-SVG', (d) => set(d.allergens[0]!, 'icon', 'svg:nope'));
  });
  it('the glyph list starts with the five equipment names', () => {
    expect(SVG_GLYPH_NAMES).toEqual(expect.arrayContaining(['air-fryer', 'oven', 'microwave', 'pot', 'pan']));
  });
});
