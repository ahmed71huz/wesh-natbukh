/**
 * FILE: src/config/config.ts
 * PURPOSE: Every tunable number and default of the app, in one place. Change a value here and the whole app follows.
 * USED BY: logic (cost, filter), wizard state, screens (steppers, slider), i18n defaults.
 */

// How much of an adult portion one child eats. 0.5 = half. Raising it makes every recipe cost more for households with children.
// This is the ONLY place the number 0.5 may be written in src/ (a guard test checks it).
export const CHILD_PORTION = 0.5;

// Ingredient ids assumed to be always at home: never priced, never counted in the cost.
// Add an id here (and keep it in ingredients.json) to make another ingredient free; remove one to start pricing it.
export const PANTRY_STAPLES = ['salt', 'pepper', 'oil', 'water'] as const;

// Most people allowed in one household (adults + children). Lower it and the plus buttons stop earlier.
export const MAX_PEOPLE = 6;

// Fewest adults allowed. 1 means a household always has at least one adult.
export const MIN_ADULTS = 1;

// Number of adults selected when the app starts.
export const DEFAULT_ADULTS = 2;

// Number of children selected when the app starts.
export const DEFAULT_CHILDREN = 0;

// Lowest budget the slider can reach, in SAR.
export const BUDGET_MIN = 20;

// Highest budget the slider can reach, in SAR.
export const BUDGET_MAX = 1000;

// How much the budget changes per slider step, in SAR.
export const BUDGET_STEP = 5;

// Budget selected when the app starts, in SAR.
export const DEFAULT_BUDGET = 100;

// Language shown first. 'ar' = Arabic (right-to-left). Change to 'en' to start in English.
export const DEFAULT_LANG = 'ar' as const;
