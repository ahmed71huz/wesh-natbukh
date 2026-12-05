/**
 * FILE: tests/unit/search.test.ts
 * PURPOSE: Checks the meal-name search and the two new routes.
 * USED BY: `npm run test`.
 */
import { describe, expect, it } from 'vitest';
import { parentRoute, parseRoute, routeToHash } from '@/app/router';
import { searchRecipes, simplify } from '@/logic/search';
import type { Recipe } from '@/data/types';

const recipe = (id: string, ar: string, en: string): Recipe => ({
  id,
  name: { ar, en },
  mealTypes: ['lunch'],
  equipment: [],
  allergens: [],
  ingredients: [],
  steps: { ar: [], en: [] },
  icon: '',
});

const LIST = [recipe('kabsa', 'كبسة دجاج', 'Chicken kabsa'), recipe('eggs', 'بيض أومليت', 'Omelette')];
const ids = (q: string) => searchRecipes(LIST, q).map((r) => r.id);

describe('searchRecipes', () => {
  it('ignores common Arabic spelling differences', () => {
    expect(ids('كبسه')).toEqual(['kabsa']);
    expect(ids('اومليت')).toEqual(['eggs']);
    expect(simplify('كَبْسَة')).toBe('كبسه');
  });
  it('searches English names in any case and needs every word', () => {
    expect(ids('KABSA chicken')).toEqual(['kabsa']);
    expect(ids('kabsa omelette')).toEqual([]);
  });
  it('returns everything for an empty search', () => {
    expect(ids('   ')).toEqual(['kabsa', 'eggs']);
  });
});

describe('dish routes', () => {
  it('parses, writes back and goes up', () => {
    expect(parseRoute('#/dishes')).toEqual({ name: 'dishes' });
    expect(parseRoute('#/dish/chicken-kabsa')).toEqual({ name: 'dish', id: 'chicken-kabsa' });
    expect(parseRoute('#/dish/BAD!')).toEqual({ name: 'welcome' });
    expect(routeToHash({ name: 'dish', id: 'a' })).toBe('#/dish/a');
    expect(parentRoute({ name: 'dish', id: 'a' })).toEqual({ name: 'dishes' });
    expect(parentRoute({ name: 'dishes' })).toEqual({ name: 'welcome' });
  });
});
