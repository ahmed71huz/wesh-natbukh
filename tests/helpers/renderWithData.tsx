/**
 * FILE: tests/helpers/renderWithData.tsx
 * PURPOSE: Renders a component inside language + wizard + data providers, using a fixture AppData (no JSON loading).
 * USED BY: screen unit tests (ingredients, equipment, allergies, results, recipe detail).
 *
 * Example:
 *   renderWithData(<MyScreen />, { data: myFixtureData, lang: 'en' });
 *   renderWithData(<MyScreen />, { dataState: { status: 'error' } });
 */
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { I18nProvider } from '@/i18n/i18n';
import { WizardProvider } from '@/app/WizardContext';
import { DataProvider, makeReadyState, type DataState } from '@/app/DataContext';
import type { WizardState } from '@/app/wizardState';
import type { AppData, Lang } from '@/data/types';

/** A tiny AppData used when a test gives none. */
export const FIXTURE_APP_DATA: AppData = {
  recipes: [
    {
      id: 'rice-dish',
      name: { ar: 'طبق أرز', en: 'Rice dish' },
      mealTypes: ['lunch'],
      equipment: ['pot'],
      allergens: [],
      ingredients: [
        { ingredientId: 'rice', quantityPerAdult: 200, unit: 'g' },
        { ingredientId: 'salt', quantityPerAdult: 2, unit: 'g' },
      ],
      steps: { ar: ['اسلق الأرز', 'قدّم', 'استمتع'], en: ['Boil the rice', 'Serve', 'Enjoy'] },
      icon: '🍚',
    },
  ],
  ingredients: [
    { id: 'rice', name: { ar: 'أرز', en: 'Rice' }, unit: 'kg', icon: '🍚', category: 'grains-bread', tags: [], isStaple: false },
    { id: 'salt', name: { ar: 'ملح', en: 'Salt' }, unit: 'kg', icon: '🧂', category: 'pantry', tags: [], isStaple: true },
  ],
  prices: { rice: { ingredientId: 'rice', unit: 'kg', priceSAR: 8, needs_review: true } },
  pricesLastUpdated: '2026-11-23',
  equipment: [{ id: 'pot', name: { ar: 'قدر', en: 'Pot' }, icon: 'svg:pot' }],
  allergenTags: [{ id: 'gluten', name: { ar: 'غلوتين', en: 'Gluten' }, icon: '🌾' }],
};

export interface RenderWithDataOptions {
  lang?: Lang;
  state?: Partial<WizardState>;
  /** Data to share (turned into a ready state). Ignored when dataState is given. */
  data?: AppData;
  /** An exact DataState, for example { status: 'error' } or { status: 'loading' }. */
  dataState?: DataState;
}

export function renderWithData(ui: ReactElement, options: RenderWithDataOptions = {}) {
  const { lang = 'ar', state, data = FIXTURE_APP_DATA, dataState } = options;
  const value = dataState ?? makeReadyState(data);
  return render(
    <I18nProvider lang={lang}>
      <WizardProvider initial={state}>
        <DataProvider value={value}>{ui}</DataProvider>
      </WizardProvider>
    </I18nProvider>,
  );
}
