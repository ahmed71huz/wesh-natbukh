/**
 * FILE: tests/unit/wizardState.test.ts
 * PURPOSE: Checks the wizard reducer rules (defaults, clamping, snapping, toggles, seeds).
 * USED BY: `npm run test`.
 */
import { describe, expect, it } from 'vitest';
import { initialWizardState, wizardReducer, type WizardState } from '@/app/wizardState';

const withState = (patch: Partial<WizardState>): WizardState => ({ ...initialWizardState, ...patch });

describe('initialWizardState', () => {
  it('has the documented defaults', () => {
    expect(initialWizardState.adults).toBe(2);
    expect(initialWizardState.children).toBe(0);
    expect(initialWizardState.budget).toBe(100);
    expect(initialWizardState.lang).toBe('ar');
    expect(initialWizardState.started).toBe(false);
    expect(initialWizardState.mealTypes).toEqual([]);
  });
});

describe('household size', () => {
  it('adults cannot go below 1', () => {
    expect(wizardReducer(initialWizardState, { type: 'setAdults', value: 0 }).adults).toBe(1);
  });
  it('6 adults: setChildren(1) clamps to 0', () => {
    const s = withState({ adults: 6 });
    expect(wizardReducer(s, { type: 'setChildren', value: 1 }).children).toBe(0);
  });
  it('5 adults + 1 child: setAdults(6) clamps to 5', () => {
    const s = withState({ adults: 5, children: 1 });
    expect(wizardReducer(s, { type: 'setAdults', value: 6 }).adults).toBe(5);
  });
  it('children cannot exceed 6 - adults and cannot go negative', () => {
    expect(wizardReducer(initialWizardState, { type: 'setChildren', value: 10 }).children).toBe(4);
    expect(wizardReducer(initialWizardState, { type: 'setChildren', value: -3 }).children).toBe(0);
  });
  it('ignores NaN', () => {
    expect(wizardReducer(initialWizardState, { type: 'setAdults', value: NaN })).toBe(initialWizardState);
    expect(wizardReducer(initialWizardState, { type: 'setChildren', value: NaN })).toBe(initialWizardState);
  });
});

describe('budget', () => {
  const setBudget = (value: number) => wizardReducer(initialWizardState, { type: 'setBudget', value }).budget;
  it('clamps to the range', () => {
    expect(setBudget(10)).toBe(20);
    expect(setBudget(5000)).toBe(1000);
  });
  it('snaps to the 5 SAR grid', () => {
    expect(setBudget(22)).toBe(20);
    expect(setBudget(23)).toBe(25);
  });
  it('ignores NaN', () => {
    expect(wizardReducer(initialWizardState, { type: 'setBudget', value: NaN })).toBe(initialWizardState);
  });
});

describe('toggles', () => {
  it('toggleMeal adds then removes, no duplicates', () => {
    const a = wizardReducer(initialWizardState, { type: 'toggleMeal', meal: 'lunch' });
    expect(a.mealTypes).toEqual(['lunch']);
    const b = wizardReducer(a, { type: 'toggleMeal', meal: 'dinner' });
    expect(b.mealTypes).toEqual(['lunch', 'dinner']);
    expect(wizardReducer(b, { type: 'toggleMeal', meal: 'lunch' }).mealTypes).toEqual(['dinner']);
  });
  it('toggleIngredient, toggleEquipment and toggleAllergen add and remove', () => {
    let s = wizardReducer(initialWizardState, { type: 'toggleIngredient', id: 'rice' });
    s = wizardReducer(s, { type: 'toggleEquipment', id: 'oven' });
    s = wizardReducer(s, { type: 'toggleAllergen', tag: 'dairy' });
    expect(s.onHand).toEqual(['rice']);
    expect(s.equipment).toEqual(['oven']);
    expect(s.excludedTags).toEqual(['dairy']);
    s = wizardReducer(s, { type: 'toggleIngredient', id: 'rice' });
    s = wizardReducer(s, { type: 'toggleEquipment', id: 'oven' });
    s = wizardReducer(s, { type: 'toggleAllergen', tag: 'dairy' });
    expect(s.onHand).toEqual([]);
    expect(s.equipment).toEqual([]);
    expect(s.excludedTags).toEqual([]);
  });
  it('does not mutate the previous state', () => {
    const before = withState({ onHand: ['rice'] });
    wizardReducer(before, { type: 'toggleIngredient', id: 'egg' });
    expect(before.onHand).toEqual(['rice']);
  });
});

describe('lang, start and seeds', () => {
  it('setLang changes only lang', () => {
    const s = wizardReducer(initialWizardState, { type: 'setLang', lang: 'en' });
    expect(s).toEqual({ ...initialWizardState, lang: 'en' });
  });
  it('start sets started', () => {
    expect(wizardReducer(initialWizardState, { type: 'start' }).started).toBe(true);
  });
  it('other actions never touch lang or started', () => {
    const s = withState({ lang: 'en', started: true });
    const next = wizardReducer(s, { type: 'setBudget', value: 200 });
    expect(next.lang).toBe('en');
    expect(next.started).toBe(true);
  });
  it('applySeed sets started: true and copies known keys', () => {
    const s = wizardReducer(initialWizardState, {
      type: 'applySeed',
      state: { mealTypes: ['breakfast'], adults: 3, children: 1, budget: 250, onHand: ['egg'] },
    });
    expect(s.started).toBe(true);
    expect(s.mealTypes).toEqual(['breakfast']);
    expect(s.adults).toBe(3);
    expect(s.children).toBe(1);
    expect(s.budget).toBe(250);
    expect(s.onHand).toEqual(['egg']);
  });
  it('applySeed ignores unknown keys and keeps household size valid', () => {
    const seed = { adults: 6, children: 4, bogus: 'x' } as unknown as Partial<WizardState>;
    const s = wizardReducer(initialWizardState, { type: 'applySeed', state: seed });
    expect(s).not.toHaveProperty('bogus');
    expect(s.adults + s.children).toBeLessThanOrEqual(6);
  });
});
