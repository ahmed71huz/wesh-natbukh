/**
 * FILE: src/app/seeds.ts
 * PURPOSE: Ready-made wizard choices ("seeds") used by end-to-end tests and Lighthouse, so they can jump straight
 *          to a screen. Open the app as /?seed=lunch-basic#/results and the choices are already filled in.
 * USED BY: main.tsx (reads the seed once at startup and passes it to App).
 *
 * BEGINNER NOTES
 * - A seed only holds choices from the fixed lists (meal types, equipment ids, allergen tag ids, numbers).
 *   It never holds free text, so nothing from the URL can be injected into the page.
 * - Unknown seed ids are ignored. After reading, we remove ?seed from the address bar with history.replaceState,
 *   so a page reload falls back to Welcome.
 * Example:
 *   // URL: /?seed=empty#/results
 *   readSeedFromLocation()  // -> { mealTypes: [...], adults: 6, ... } and the URL becomes /#/results
 */
import type { WizardState } from '@/app/wizardState';

export const SEEDS: Readonly<Record<string, Partial<WizardState>>> = {
  'lunch-basic': {
    mealTypes: ['lunch'],
    adults: 2,
    children: 0,
    onHand: [],
    equipment: ['pot', 'pan'],
    excludedTags: [],
    budget: 100,
    lang: 'ar',
  },
  'light-meals': {
    mealTypes: ['breakfast', 'snack'],
    adults: 1,
    children: 0,
    onHand: [],
    equipment: [],
    excludedTags: ['gluten', 'eggs'],
    budget: 50,
  },
  'family-allergy': {
    mealTypes: ['breakfast', 'lunch', 'dinner', 'snack'],
    adults: 2,
    children: 2,
    onHand: [],
    equipment: ['airFryer', 'oven', 'microwave', 'pot', 'pan'],
    excludedTags: ['dairy', 'nuts'],
    budget: 300,
  },
  // Always gives zero results (every recipe costs more than 20 SAR for 6 adults).
  empty: {
    mealTypes: ['breakfast', 'lunch', 'dinner', 'snack'],
    adults: 6,
    children: 0,
    onHand: [],
    equipment: [],
    excludedTags: [],
    budget: 20,
  },
};

/** Reads ?seed=<id> from the address bar, removes it from the URL, and returns the matching seed (or null). */
export function readSeedFromLocation(): Partial<WizardState> | null {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('seed');
  if (id === null) return null;

  // Remove only the seed parameter; keep other parameters and the #hash route as they are.
  params.delete('seed');
  const query = params.toString();
  const cleanUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  window.history.replaceState(window.history.state, '', cleanUrl);

  // hasOwnProperty keeps names like "constructor" or "__proto__" from matching.
  if (!Object.prototype.hasOwnProperty.call(SEEDS, id)) return null;
  const seed = SEEDS[id];
  // Return a copy so nobody can change the table by accident.
  return seed ? { ...seed } : null;
}
