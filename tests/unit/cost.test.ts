import { describe, expect, it } from 'vitest';
import {
  calculateRecipeCost,
  convertQuantity,
  getPortionMultiplier,
  isStaple,
  isWithinBudget,
  roundRowSar,
  roundSar,
} from '@/logic/cost';
import { CHILD_PORTION, PANTRY_STAPLES } from '@/config/config';
import { CHICKEN_STEW, makeRecipe, RICE_DISH } from '../fixtures/recipes';
import { FIXTURE_PRICES } from '../fixtures/prices';

const NONE = new Set<string>();

describe('getPortionMultiplier (AC-C1, AC-3.5, AC-3.6)', () => {
  it('uses the config child portion', () => {
    expect(CHILD_PORTION).toBeGreaterThan(0);
    expect(getPortionMultiplier(2, 2)).toBeCloseTo(3.0, 10);
    expect(getPortionMultiplier(1, 0)).toBeCloseTo(1.0, 10);
    expect(getPortionMultiplier(4, 2)).toBeCloseTo(5.0, 10);
    expect(getPortionMultiplier(1, 2)).toBeCloseTo(2.0, 10);
  });
  it('accepts another child portion', () => {
    expect(getPortionMultiplier(2, 2, 0.6)).toBeCloseTo(3.2, 10);
  });
});

describe('convertQuantity', () => {
  it('converts small units to price units', () => {
    expect(convertQuantity(200, 'g', 'kg')).toBeCloseTo(0.2, 10);
    expect(convertQuantity(1500, 'ml', 'litre')).toBeCloseTo(1.5, 10);
  });
  it('keeps same-unit quantities', () => {
    expect(convertQuantity(2, 'kg', 'kg')).toBe(2);
    expect(convertQuantity(3, 'litre', 'litre')).toBe(3);
    expect(convertQuantity(4, 'piece', 'piece')).toBe(4);
  });
  it('throws on a dimension mismatch', () => {
    expect(() => convertQuantity(10, 'g', 'litre')).toThrow();
    expect(() => convertQuantity(10, 'ml', 'kg')).toThrow();
    expect(() => convertQuantity(10, 'piece', 'kg')).toThrow();
    expect(() => convertQuantity(10, 'kg', 'piece')).toThrow();
  });
});

describe('isStaple (AC-C4)', () => {
  it('knows the config staples', () => {
    for (const id of PANTRY_STAPLES) expect(isStaple(id)).toBe(true);
    expect(isStaple('rice')).toBe(false);
  });
  it('accepts a custom list', () => {
    expect(isStaple('rice', ['rice'])).toBe(true);
    expect(isStaple('salt', ['rice'])).toBe(false);
  });
});

describe('calculateRecipeCost', () => {
  it('prices 200 g rice for 2 adults + 2 children: 0.6 kg costs 4.80 (AC-C1, AC-C2)', () => {
    const cost = calculateRecipeCost(RICE_DISH, { adults: 2, children: 2, onHand: NONE, prices: FIXTURE_PRICES });
    const rice = cost.lines[0];
    expect(rice?.status).toBe('buy');
    expect(rice?.unit).toBe('kg');
    expect(rice?.quantity).toBeCloseTo(0.6, 10);
    expect(rice?.unitPriceSAR).toBe(8);
    expect(rice?.costSAR).toBeCloseTo(4.8, 10);
    expect(cost.multiplier).toBeCloseTo(3, 10);
    expect(cost.missingCostSAR).toBeCloseTo(4.8, 10);
    expect(cost.fullCostSAR).toBeCloseTo(4.8, 10);
    expect(cost.recipeId).toBe('rice-dish');
  });

  it('prices 0.3 kg at 10 SAR/kg as 3.00', () => {
    const cost = calculateRecipeCost(CHICKEN_STEW, { adults: 1, children: 0, onHand: NONE, prices: FIXTURE_PRICES });
    expect(cost.missingCostSAR).toBeCloseTo(3.0, 10);
  });

  it('does not round costs (AC-C5)', () => {
    const cost = calculateRecipeCost(CHICKEN_STEW, { adults: 1, children: 2, onHand: NONE, prices: FIXTURE_PRICES, childPortion: 0.7 });
    // multiplier 2.4, 0.72 kg, 7.2 SAR: a float that is not a whole number or 2 decimals by construction
    expect(cost.missingCostSAR).toBeCloseTo(7.2, 10);
    expect(cost.missingCostSAR).not.toBe(roundSar(cost.missingCostSAR));
  });

  it('on-hand ingredients add 0 to missing cost but stay in full cost (AC-C3)', () => {
    const cost = calculateRecipeCost(RICE_DISH, { adults: 2, children: 2, onHand: new Set(['rice']), prices: FIXTURE_PRICES });
    expect(cost.lines[0]?.status).toBe('have');
    expect(cost.lines[0]?.costSAR).toBeCloseTo(4.8, 10);
    expect(cost.missingCostSAR).toBe(0);
    expect(cost.fullCostSAR).toBeCloseTo(4.8, 10);
  });

  it('staples are never bought, never need a price, even when on hand (AC-C4)', () => {
    const cost = calculateRecipeCost(RICE_DISH, { adults: 1, children: 0, onHand: new Set(['salt']), prices: FIXTURE_PRICES });
    const salt = cost.lines[1];
    expect(salt).toEqual({ ingredientId: 'salt', status: 'staple', quantity: null, unit: null, unitPriceSAR: null, costSAR: 0 });
    expect(cost.lines.some((l) => l.ingredientId === 'salt' && l.status === 'buy')).toBe(false);
    expect(FIXTURE_PRICES['salt']).toBeUndefined();
  });

  it('a custom staples list changes behaviour', () => {
    // rice becomes a staple: free. salt is no longer a staple, so it needs a price and throws.
    const riceFree = makeRecipe('r', { mealTypes: ['lunch'], ingredients: [{ ingredientId: 'rice', quantityPerAdult: 200, unit: 'g' }] });
    const cost = calculateRecipeCost(riceFree, { adults: 1, children: 0, onHand: NONE, prices: FIXTURE_PRICES, staples: ['rice'] });
    expect(cost.missingCostSAR).toBe(0);
    expect(cost.lines[0]?.status).toBe('staple');
    expect(() =>
      calculateRecipeCost(RICE_DISH, { adults: 1, children: 0, onHand: NONE, prices: FIXTURE_PRICES, staples: [] }),
    ).toThrow('Missing price for salt');
  });

  it('throws when a non-staple has no price (AC-C6 safety net)', () => {
    expect(() => calculateRecipeCost(RICE_DISH, { adults: 1, children: 0, onHand: NONE, prices: {} })).toThrow('Missing price for rice');
  });

  it('keeps lines in recipe order', () => {
    const cost = calculateRecipeCost(RICE_DISH, { adults: 1, children: 0, onHand: NONE, prices: FIXTURE_PRICES });
    expect(cost.lines.map((l) => l.ingredientId)).toEqual(['rice', 'salt']);
  });
});

describe('isWithinBudget (AC-C3)', () => {
  it('passes and fails around the budget', () => {
    // A recipe with full cost 150 and missing cost 40: only the missing cost is compared.
    expect(isWithinBudget(40, 50)).toBe(true);
    expect(isWithinBudget(40, 30)).toBe(false);
  });
  it('equal passes, also with float noise', () => {
    expect(isWithinBudget(50, 50)).toBe(true);
    expect(isWithinBudget(50.0000000001, 50)).toBe(true);
    expect(isWithinBudget(50.01, 50)).toBe(false);
  });
});

describe('rounding for display only (AC-C5)', () => {
  it('roundSar rounds to whole SAR', () => {
    expect(roundSar(4.8)).toBe(5);
    expect(roundSar(4.4)).toBe(4);
  });
  it('roundRowSar rounds to 2 decimals', () => {
    expect(roundRowSar(4.8000000000001)).toBe(4.8);
    expect(roundRowSar(1.005)).toBe(1.01);
    expect(roundRowSar(3)).toBe(3);
  });
});
