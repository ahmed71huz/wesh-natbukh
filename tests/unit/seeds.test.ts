// @vitest-environment jsdom
/**
 * FILE: tests/unit/seeds.test.ts
 * PURPOSE: Checks the four ?seed scenarios: lookup, URL cleanup, unknown ids, and that every seed obeys the app limits.
 * USED BY: `npm run test`.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SEEDS, readSeedFromLocation } from '@/app/seeds';
import { BUDGET_MAX, BUDGET_MIN, BUDGET_STEP, MAX_PEOPLE, MIN_ADULTS } from '@/config/config';
import { EQUIPMENT_IDS, MEAL_TYPES } from '@/data/types';
import { getAllergenTags } from '@/data/dataSource';

const SEED_IDS = ['lunch-basic', 'light-meals', 'family-allergy', 'empty'];

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('readSeedFromLocation', () => {
  it.each(SEED_IDS)('returns the table entry for %s and strips the seed from the URL', (id) => {
    window.history.replaceState(null, '', `/?seed=${id}#/results`);
    expect(readSeedFromLocation()).toEqual(SEEDS[id]);
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('#/results');
  });

  it('returns null for an unknown id and still strips it', () => {
    window.history.replaceState(null, '', '/?seed=nope#/meal');
    expect(readSeedFromLocation()).toBeNull();
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('#/meal');
  });

  it('ignores names that exist on every object', () => {
    window.history.replaceState(null, '', '/?seed=constructor');
    expect(readSeedFromLocation()).toBeNull();
  });

  it('returns null and changes nothing when there is no seed', () => {
    window.history.replaceState(null, '', '/?x=1#/meal');
    expect(readSeedFromLocation()).toBeNull();
    expect(window.location.search).toBe('?x=1');
  });

  it('keeps other query parameters', () => {
    window.history.replaceState(null, '', '/?a=1&seed=empty&b=2');
    readSeedFromLocation();
    expect(window.location.search).toBe('?a=1&b=2');
  });
});

describe('seed table', () => {
  it('has exactly the four documented seeds', () => {
    expect(Object.keys(SEEDS).sort()).toEqual([...SEED_IDS].sort());
  });

  // Allergen tag ids come from the data, loaded through dataSource (the only file allowed to read the JSON).
  let tagIds = new Set<string>();
  beforeAll(async () => {
    tagIds = new Set((await getAllergenTags()).map((a) => a.id));
  });

  it.each(SEED_IDS)('%s obeys the limits', (id) => {
    const s = SEEDS[id];
    expect(s).toBeDefined();
    const adults = s?.adults ?? 0;
    const children = s?.children ?? 0;
    expect(adults).toBeGreaterThanOrEqual(MIN_ADULTS);
    expect(adults + children).toBeLessThanOrEqual(MAX_PEOPLE);
    const budget = s?.budget ?? -1;
    expect(budget).toBeGreaterThanOrEqual(BUDGET_MIN);
    expect(budget).toBeLessThanOrEqual(BUDGET_MAX);
    expect((budget - BUDGET_MIN) % BUDGET_STEP).toBe(0);
    for (const e of s?.equipment ?? []) expect(EQUIPMENT_IDS).toContain(e);
    for (const m of s?.mealTypes ?? []) expect(MEAL_TYPES).toContain(m);
    for (const tag of s?.excludedTags ?? []) expect(tagIds.has(tag)).toBe(true);
    expect(s?.onHand).toEqual([]);
  });
});
