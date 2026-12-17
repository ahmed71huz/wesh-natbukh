/**
 * FILE: src/logic/search.ts
 * PURPOSE: Finds meals by name for the "I want a specific meal" screen.
 * USED BY: screens/DishesScreen.tsx.
 *
 * BEGINNER NOTES
 * - People type Arabic in different ways: "كبسه" for "كبسة", "ا" for "أ". We make both sides look the same before
 *   comparing, so the search still finds the meal.
 * - Both the Arabic and the English name are searched, whatever language the page is in.
 */
import type { Recipe } from '@/data/types';

/** Example: simplify('كَبْسَة') -> 'كبسه'; simplify(' Rice ') -> 'rice'. */
export function simplify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ٟـ]/g, '') // Arabic vowel marks and the stretching line
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

/** Every typed word must appear in the name. An empty search returns everything. */
export function searchRecipes(recipes: readonly Recipe[], query: string): Recipe[] {
  const words = simplify(query).split(/\s+/).filter(Boolean);
  return recipes.filter((r) => {
    const names = `${simplify(r.name.ar)} ${simplify(r.name.en)} ${simplify(r.name.fil ?? '')}`;
    return words.every((w) => names.includes(w));
  });
}
