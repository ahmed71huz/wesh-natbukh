/**
 * FILE: src/app/wizardState.ts
 * PURPOSE: The "memory" of the wizard: what the user picked so far (meal, people, ingredients, budget...), and the rules for changing it.
 * USED BY: WizardContext (provides it to screens), screens (dispatch actions), AppShell (seeds, route guard).
 *
 * BEGINNER NOTES - what is a reducer?
 * A reducer is just a plain function: (oldState, action) => newState.
 *   - "state" is an object holding all the current choices.
 *   - "action" is a small object describing what happened, e.g. { type: 'setBudget', value: 150 }.
 *   - The function returns a NEW state object. It never changes the old one and never does I/O ("pure").
 * Example:
 *   wizardReducer(initialWizardState, { type: 'setBudget', value: 150 }).budget  // 150
 * Keeping all the rules in one pure function makes them easy to unit-test without any screen.
 */
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_STEP,
  DEFAULT_ADULTS,
  DEFAULT_BUDGET,
  DEFAULT_CHILDREN,
  DEFAULT_LANG,
  MAX_PEOPLE,
  MIN_ADULTS,
} from '@/config/config';
import type { AllergenTagId, EquipmentId, Lang, MealType } from '@/data/types';

export interface WizardState {
  lang: Lang; // default DEFAULT_LANG ('ar')
  started: boolean; // false until Start is pressed (or a seed is applied)
  mealTypes: MealType[];
  adults: number;
  children: number;
  onHand: string[]; // ingredient ids the user already has
  equipment: EquipmentId[];
  excludedTags: AllergenTagId[];
  budget: number; // in SAR
  picked: string[]; // recipe ids ticked on the results screen, to send by WhatsApp
}

export type WizardAction =
  | { type: 'setLang'; lang: Lang }
  | { type: 'start' }
  | { type: 'toggleMeal'; meal: MealType }
  | { type: 'setAdults'; value: number }
  | { type: 'setChildren'; value: number }
  | { type: 'toggleIngredient'; id: string }
  | { type: 'toggleEquipment'; id: EquipmentId }
  | { type: 'toggleAllergen'; tag: AllergenTagId }
  | { type: 'setBudget'; value: number }
  | { type: 'togglePicked'; id: string }
  | { type: 'applySeed'; state: Partial<WizardState> }; // sets started: true

// The state when the app opens. Arrays are empty; numbers come from config.ts.
export const initialWizardState: WizardState = {
  lang: DEFAULT_LANG,
  started: false,
  mealTypes: [],
  adults: DEFAULT_ADULTS,
  children: DEFAULT_CHILDREN,
  onHand: [],
  equipment: [],
  excludedTags: [],
  budget: DEFAULT_BUDGET,
  picked: [],
};

/** Keeps `value` between `min` and `max` (inclusive). */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Adds `item` to the list if missing, removes it if present.
 * Returns a NEW array (never edits the old one) so React sees the change.
 */
function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

/** Rounds a budget to the slider grid: BUDGET_MIN + k * BUDGET_STEP, then keeps it in range. */
function snapBudget(value: number): number {
  const snapped = BUDGET_MIN + Math.round((value - BUDGET_MIN) / BUDGET_STEP) * BUDGET_STEP;
  return clamp(snapped, BUDGET_MIN, BUDGET_MAX);
}

/**
 * Copies from a seed only the keys we know, so unknown extra keys are ignored.
 * (A "seed" is a ready-made set of answers used for demos and tests.)
 */
function pickKnownKeys(seed: Partial<WizardState>): Partial<WizardState> {
  const out: Partial<WizardState> = {};
  if (seed.lang !== undefined) out.lang = seed.lang;
  if (seed.mealTypes !== undefined) out.mealTypes = [...seed.mealTypes];
  if (seed.adults !== undefined && Number.isFinite(seed.adults)) out.adults = seed.adults;
  if (seed.children !== undefined && Number.isFinite(seed.children)) out.children = seed.children;
  if (seed.onHand !== undefined) out.onHand = [...seed.onHand];
  if (seed.equipment !== undefined) out.equipment = [...seed.equipment];
  if (seed.excludedTags !== undefined) out.excludedTags = [...seed.excludedTags];
  if (seed.budget !== undefined && Number.isFinite(seed.budget)) out.budget = snapBudget(seed.budget);
  return out;
}

/** The reducer: given the current state and an action, returns the next state. Pure. */
export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case 'setLang':
      return { ...state, lang: action.lang };
    case 'start':
      return { ...state, started: true };
    case 'toggleMeal':
      return { ...state, mealTypes: toggle(state.mealTypes, action.meal) };
    case 'setAdults': {
      if (Number.isNaN(action.value)) return state; // ignore garbage
      const adults = clamp(Math.round(action.value), MIN_ADULTS, MAX_PEOPLE - state.children);
      return { ...state, adults };
    }
    case 'setChildren': {
      if (Number.isNaN(action.value)) return state;
      const children = clamp(Math.round(action.value), 0, MAX_PEOPLE - state.adults);
      return { ...state, children };
    }
    case 'toggleIngredient':
      return { ...state, onHand: toggle(state.onHand, action.id) };
    case 'toggleEquipment':
      return { ...state, equipment: toggle(state.equipment, action.id) };
    case 'toggleAllergen':
      return { ...state, excludedTags: toggle(state.excludedTags, action.tag) };
    case 'setBudget': {
      if (Number.isNaN(action.value)) return state;
      return { ...state, budget: snapBudget(action.value) };
    }
    case 'togglePicked':
      return { ...state, picked: toggle(state.picked, action.id) };
    case 'applySeed': {
      const next = { ...state, ...pickKnownKeys(action.state), started: true };
      // Make sure a seed can never break the household-size rule.
      next.adults = clamp(next.adults, MIN_ADULTS, MAX_PEOPLE);
      next.children = clamp(next.children, 0, MAX_PEOPLE - next.adults);
      return next;
    }
    default:
      return state;
  }
}
