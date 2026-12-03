import { describe, expect, it } from 'vitest';
import { hasUnreviewedPrices } from '@/logic/prices';
import { FIXTURE_PRICES, price } from '../fixtures/prices';

describe('hasUnreviewedPrices', () => {
  it('is false for reviewed prices and an empty map', () => {
    expect(hasUnreviewedPrices(FIXTURE_PRICES)).toBe(false);
    expect(hasUnreviewedPrices({})).toBe(false);
  });
  it('is true when any entry needs review', () => {
    expect(hasUnreviewedPrices({ ...FIXTURE_PRICES, tea: price('tea', 'kg', 30, true) })).toBe(true);
  });
});
