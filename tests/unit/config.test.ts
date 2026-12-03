/**
 * FILE: tests/unit/config.test.ts
 * PURPOSE: Smoke test that the config constants keep the values the rest of the app (and the specs) rely on.
 * USED BY: `npm run test`.
 */
import { describe, expect, it } from 'vitest';
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_STEP,
  CHILD_PORTION,
  DEFAULT_ADULTS,
  DEFAULT_BUDGET,
  DEFAULT_CHILDREN,
  DEFAULT_LANG,
  MAX_PEOPLE,
  MIN_ADULTS,
  PANTRY_STAPLES,
} from '@/config/config';

describe('config constants', () => {
  it('a child eats half an adult portion', () => {
    expect(CHILD_PORTION).toBe(0.5);
  });

  it('the pantry staples are salt, pepper, oil and water', () => {
    expect([...PANTRY_STAPLES]).toEqual(['salt', 'pepper', 'oil', 'water']);
  });

  it('people and budget limits are 6 / 1 / 20 / 1000 / 5 / 100', () => {
    expect(MAX_PEOPLE).toBe(6);
    expect(MIN_ADULTS).toBe(1);
    expect(BUDGET_MIN).toBe(20);
    expect(BUDGET_MAX).toBe(1000);
    expect(BUDGET_STEP).toBe(5);
    expect(DEFAULT_BUDGET).toBe(100);
  });

  it('defaults are 2 adults, 0 children and Arabic', () => {
    expect(DEFAULT_ADULTS).toBe(2);
    expect(DEFAULT_CHILDREN).toBe(0);
    expect(DEFAULT_LANG).toBe('ar');
  });
});
