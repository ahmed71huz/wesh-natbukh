/**
 * FILE: tests/unit/share.test.ts
 * PURPOSE: Checks the WhatsApp message: amounts are summed, owned items are left out, the link is encoded.
 * USED BY: `npm run test`.
 */
import { describe, expect, it } from 'vitest';
import type { RecipeCost } from '@/logic/cost';
import { buildShareText, mergeMissing, whatsappUrl } from '@/logic/share';
import { wizardReducer, initialWizardState } from '@/app/wizardState';

const line = (ingredientId: string, status: 'buy' | 'have', quantity: number) => ({
  ingredientId,
  status,
  quantity,
  unit: 'kg' as const,
  unitPriceSAR: 10,
  costSAR: quantity * 10,
});

const cost = (recipeId: string, lines: RecipeCost['lines'], missingCostSAR: number): RecipeCost => ({
  recipeId,
  multiplier: 2,
  lines,
  missingCostSAR,
  fullCostSAR: missingCostSAR,
});

describe('mergeMissing', () => {
  it('sums an ingredient needed by two meals, adds the totals and skips owned items', () => {
    const list = mergeMissing([
      cost('a', [line('onion', 'buy', 0.1), line('rice', 'have', 1)], 1),
      cost('b', [line('onion', 'buy', 0.2)], 2),
    ]);
    expect(list.lines).toHaveLength(1);
    expect(list.lines[0]?.ingredientId).toBe('onion');
    expect(list.lines[0]?.quantity).toBeCloseTo(0.3, 9);
    expect(list.totalSAR).toBeCloseTo(3, 9);
  });

  it('does not change the costs it was given', () => {
    const first = cost('a', [line('onion', 'buy', 0.1)], 1);
    mergeMissing([first, cost('b', [line('onion', 'buy', 0.2)], 2)]);
    expect(first.lines[0]?.quantity).toBe(0.1);
  });
});

describe('message and link', () => {
  const base = {
    title: 'T',
    people: 'P',
    meals: ['One', 'Two'],
    buyHeading: 'Buy',
    buySections: [{ heading: 'Vegetables', rows: ['Onion: 300 g'] }],
    nothingToBuy: 'Nothing',
    totalLine: 'Total: 3.00 SAR',
    notes: ['Check labels'],
    siteUrl: 'site',
  };

  it('numbers the meals and lists what to buy with the total', () => {
    const text = buildShareText(base);
    expect(text).toContain('1. One\n2. Two');
    expect(text).toContain('- Onion: 300 g');
    expect(text).toContain('Total: 3.00 SAR');
    expect(text.endsWith('Check labels\nsite')).toBe(true);
  });

  it('says there is nothing to buy instead of an empty list', () => {
    const text = buildShareText({ ...base, buySections: [] });
    expect(text).toContain('Nothing');
    expect(text).not.toContain('Total:');
  });

  it('encodes spaces, new lines, & and Arabic so the whole text survives', () => {
    const text = 'وجبة a & b\nc';
    const url = new URL(whatsappUrl(text));
    expect(url.hostname).toBe('wa.me');
    expect(url.searchParams.get('text')).toBe(text);
  });
});

describe('picked meals in the wizard state', () => {
  it('ticks and unticks a meal', () => {
    const on = wizardReducer(initialWizardState, { type: 'togglePicked', id: 'a' });
    expect(on.picked).toEqual(['a']);
    expect(wizardReducer(on, { type: 'togglePicked', id: 'a' }).picked).toEqual([]);
  });
});
