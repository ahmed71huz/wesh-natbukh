/**
 * FILE: tests/unit/languages.test.ts
 * PURPOSE: No text may be missing in Filipino (whole site) or Hindi (the WhatsApp message only).
 */
import { describe, expect, it } from 'vitest';
import { getAllergenTags, getEquipment, getIngredients, getRecipes } from '@/data/dataSource';
import { INGREDIENT_CATEGORIES, PRICE_UNITS } from '@/data/types';
import { messageTranslator } from '@/i18n/message';
import hi from '@/i18n/message-hi.json';
import translations from '@/i18n/translations.json';

const dict = translations as Record<string, { ar: string; en: string; fil: string }>;
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

const MESSAGE_KEYS = [
  'share.title', 'share.nothing', 'detail.people', 'detail.buy', 'detail.total', 'dishes.contains', 'dishes.separator',
  'notice.allergy', 'results.sample_notice', 'currency.sar', 'unit.g', 'unit.ml',
  ...PRICE_UNITS.map((u) => `unit.${u}`),
  ...INGREDIENT_CATEGORIES.map((c) => `category.${c}`),
];

describe('Filipino', () => {
  it('has every UI text, with the same placeholders as English', () => {
    for (const [key, entry] of Object.entries(dict)) {
      expect(entry.fil?.trim(), key).toBeTruthy();
      expect(placeholders(entry.fil), key).toEqual(placeholders(entry.en));
    }
  });

  it('has every data name and every recipe step', async () => {
    const named = [...(await getRecipes()), ...(await getIngredients()), ...(await getAllergenTags()), ...(await getEquipment())];
    for (const item of named) expect(item.name.fil?.trim(), item.id).toBeTruthy();
    for (const r of await getRecipes()) {
      expect(r.steps.fil, r.id).toHaveLength(r.steps.en.length);
      for (const step of r.steps.fil ?? []) expect(step.trim(), r.id).not.toBe('');
    }
  });
});

describe('Hindi message', () => {
  it('has every recipe, ingredient and allergen name', async () => {
    const groups = [
      [await getRecipes(), hi.recipes],
      [await getIngredients(), hi.ingredients],
      [await getAllergenTags(), hi.allergens],
    ] as const;
    for (const [items, names] of groups) {
      for (const item of items) expect((names as Record<string, string>)[item.id]?.trim(), item.id).toBeTruthy();
    }
  });

  it('has every text the message uses, with the same placeholders', () => {
    const ui = hi.ui as Record<string, string>;
    for (const key of MESSAGE_KEYS) {
      expect(ui[key], key).toBeTruthy();
      expect(placeholders(ui[key] ?? ''), key).toEqual(placeholders(dict[key]!.en));
    }
  });

  it('translates into Hindi and fills placeholders', () => {
    const m = messageTranslator('hi');
    expect(m.t('detail.people', { adults: 2, children: 1 })).toBe('बड़े: 2, बच्चे: 1');
    expect(m.name('ingredients', 'onion', { ar: 'بصل', en: 'Onion' })).toBe('प्याज़');
  });
});
