// @vitest-environment jsdom
/**
 * FILE: tests/unit/recipeDetail.test.tsx
 * PURPOSE: Checks the recipe detail screen: have/need split, exact quantities and prices, the total of what is
 *          missing, steps in both languages, equipment, allergy notice, loading and the unknown-id state.
 * USED BY: `npm run test`.
 *
 * FIXTURE NUMBERS (2 adults + 2 children, CHILD_PORTION 0.5 -> multiplier 3)
 *   rice    200 g per adult -> 600 g,  8 SAR/kg   -> 4.80 SAR (buy)
 *   tomato  1 piece per adult -> 3 pcs, 2 SAR/piece -> 6.00 SAR (buy)
 *   lentils 100 g per adult -> 300 g, on hand       -> "have"
 *   salt    staple          -> "at home", no price
 *   missing total = 4.80 + 6.00 = 10.80
 */
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecipeDetailScreen } from '@/screens/RecipeDetailScreen';
import { navigate } from '@/app/router';
import type { AppData } from '@/data/types';
import { renderWithData } from '../helpers/renderWithData';

const DATA: AppData = {
  recipes: [
    {
      id: 'rice-bowl',
      name: { ar: 'وعاء أرز', en: 'Rice bowl' },
      mealTypes: ['lunch', 'dinner'],
      equipment: ['pot'],
      allergens: [],
      ingredients: [
        { ingredientId: 'rice', quantityPerAdult: 200, unit: 'g' },
        { ingredientId: 'tomato', quantityPerAdult: 1, unit: 'piece' },
        { ingredientId: 'lentils', quantityPerAdult: 100, unit: 'g' },
        { ingredientId: 'salt', quantityPerAdult: 2, unit: 'g' },
      ],
      steps: { ar: ['اسلق الأرز', 'أضف الطماطم', 'قدّم'], en: ['Boil the rice', 'Add the tomato', 'Serve'] },
      icon: '🍚',
    },
    {
      id: 'plain-salad',
      name: { ar: 'سلطة', en: 'Plain salad' },
      mealTypes: ['snack'],
      equipment: [],
      allergens: [],
      ingredients: [{ ingredientId: 'tomato', quantityPerAdult: 1, unit: 'piece' }],
      steps: { ar: ['قطّع', 'قدّم', 'استمتع'], en: ['Chop', 'Serve', 'Enjoy'] },
      icon: '🥗',
    },
  ],
  ingredients: [
    { id: 'rice', name: { ar: 'أرز', en: 'Rice' }, unit: 'kg', icon: '🍚', category: 'grains-bread', tags: [], isStaple: false },
    { id: 'tomato', name: { ar: 'طماطم', en: 'Tomato' }, unit: 'piece', icon: '🍅', category: 'vegetables', tags: [], isStaple: false },
    { id: 'lentils', name: { ar: 'عدس', en: 'Lentils' }, unit: 'kg', icon: '🫘', category: 'legumes', tags: [], isStaple: false },
    { id: 'salt', name: { ar: 'ملح', en: 'Salt' }, unit: 'kg', icon: '🧂', category: 'pantry', tags: [], isStaple: true },
  ],
  prices: {
    rice: { ingredientId: 'rice', unit: 'kg', priceSAR: 8, needs_review: false },
    tomato: { ingredientId: 'tomato', unit: 'piece', priceSAR: 2, needs_review: false },
    lentils: { ingredientId: 'lentils', unit: 'kg', priceSAR: 12, needs_review: false },
  },
  pricesLastUpdated: '2026-11-23',
  equipment: [{ id: 'pot', name: { ar: 'قدر', en: 'Pot' }, icon: '🍲' }],
  allergenTags: [],
};

const HOUSEHOLD = { started: true, adults: 2, children: 2, onHand: ['lentils'] };

function open(id: string): void {
  act(() => navigate({ name: 'recipe', id }));
}

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
});

describe('RecipeDetailScreen', () => {
  it('shows the rice row as 600 g and 4.80 for 2 adults + 2 children', () => {
    open('rice-bowl');
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: HOUSEHOLD });
    const row = screen.getByTestId('buy-item-rice');
    expect(row).toHaveTextContent('Rice');
    expect(row).toHaveTextContent('600 g');
    expect(within(row).getByTestId('buy-cost')).toHaveTextContent('4.80');
    expect(within(row).getByTestId('buy-cost').getAttribute('data-cost')).toBe('4.8');
  });

  it('applies the child portion: 1 adult = 200 g, 1 adult + 2 children = 400 g', () => {
    open('rice-bowl');
    const { unmount } = renderWithData(<RecipeDetailScreen />, {
      data: DATA, lang: 'en', state: { ...HOUSEHOLD, adults: 1, children: 0 },
    });
    expect(screen.getByTestId('buy-item-rice')).toHaveTextContent('200 g');
    expect(screen.getByTestId('buy-item-rice')).toHaveTextContent('1.60');
    unmount();
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: { ...HOUSEHOLD, adults: 1, children: 2 } });
    expect(screen.getByTestId('buy-item-rice')).toHaveTextContent('400 g');
    expect(screen.getByTestId('buy-item-rice')).toHaveTextContent('3.20');
  });

  it('puts the on-hand ingredient in have (with quantity) and not in buy; staples are at home with no price', () => {
    open('rice-bowl');
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: HOUSEHOLD });
    const have = screen.getByTestId('have-list');
    const lentils = within(have).getByTestId('have-item-lentils');
    expect(lentils).toHaveTextContent('300 g');
    expect(screen.queryByTestId('buy-item-lentils')).toBeNull();
    const salt = within(have).getByTestId('have-item-salt');
    expect(salt).toHaveTextContent('At home');
    expect(salt).not.toHaveTextContent('SAR');
    expect(screen.queryByTestId('buy-item-salt')).toBeNull();
    // Buy list holds exactly the two missing items.
    expect(within(screen.getByTestId('buy-list')).getAllByTestId('buy-cost')).toHaveLength(2);
  });

  it('total of what is missing is 10.80 and matches the sum of the rows', () => {
    open('rice-bowl');
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: HOUSEHOLD });
    const total = screen.getByTestId('buy-total');
    expect(total).toHaveTextContent('10.80');
    const rows = screen.getAllByTestId('buy-cost');
    const sum = rows.reduce((acc, el) => acc + Number(el.getAttribute('data-cost')), 0);
    expect(Math.abs(Number(total.getAttribute('data-cost')) - sum)).toBeLessThan(0.0001);
    const roundedSum = rows.reduce((acc, el) => acc + Math.round(Number(el.getAttribute('data-cost')) * 100) / 100, 0);
    expect(Math.abs(Number(total.textContent?.match(/[\d.]+/)?.[0]) - roundedSum)).toBeLessThan(1);
  });

  it('shows the nothing-to-buy message and a total of 0.00 when everything is on hand', () => {
    open('plain-salad');
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: { ...HOUSEHOLD, onHand: ['tomato'] } });
    expect(screen.getByText('You have everything for this meal.')).toBeInTheDocument();
    expect(screen.queryByTestId('buy-list')).toBeNull();
    expect(screen.getByTestId('buy-total')).toHaveTextContent('0.00');
    expect(screen.getByTestId('buy-total').getAttribute('data-cost')).toBe('0');
  });

  it('renders the steps as an ordered list in both languages', () => {
    open('rice-bowl');
    const en = renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: HOUSEHOLD });
    let list = screen.getByTestId('steps-list');
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Boil the rice', 'Add the tomato', 'Serve',
    ]);
    en.unmount();
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'ar', state: HOUSEHOLD });
    list = screen.getByTestId('steps-list');
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'اسلق الأرز', 'أضف الطماطم', 'قدّم',
    ]);
    expect(screen.getByTestId('screen-heading')).toHaveTextContent('وعاء أرز');
  });

  it('shows people, meals, equipment and the allergy notice', () => {
    open('rice-bowl');
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: HOUSEHOLD });
    expect(screen.getByTestId('screen-heading')).toHaveTextContent('Rice bowl');
    expect(screen.getByTestId('people-used')).toHaveTextContent('Adults: 2, Children: 2');
    expect(screen.getByTestId('meals-used')).toHaveTextContent('Lunch');
    expect(screen.getByTestId('meals-used')).toHaveTextContent('Dinner');
    expect(screen.getByTestId('equipment-used')).toHaveTextContent('Pot');
    expect(screen.getByTestId('allergy-notice')).toBeInTheDocument();
    expect(screen.queryByTestId('next-button')).toBeNull();
  });

  it('says no equipment is needed when the recipe has none', () => {
    open('plain-salad');
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: HOUSEHOLD });
    expect(screen.getByTestId('equipment-used')).toHaveTextContent('No equipment needed');
  });

  it('shows recipe-not-found for an unknown id and the button goes to results', () => {
    open('does-not-exist');
    renderWithData(<RecipeDetailScreen />, { data: DATA, lang: 'en', state: HOUSEHOLD });
    expect(screen.getByTestId('recipe-not-found')).toBeInTheDocument();
    expect(screen.queryByTestId('recipe-detail')).toBeNull();
    fireEvent.click(screen.getByTestId('back-to-results-button'));
    expect(window.location.hash).toBe('#/results');
  });

  it('shows a loading block while data loads and no detail', () => {
    open('rice-bowl');
    renderWithData(<RecipeDetailScreen />, { lang: 'en', state: HOUSEHOLD, dataState: { status: 'loading' } });
    expect(screen.getByRole('status')).toHaveTextContent('Loading...');
    expect(screen.queryByTestId('recipe-detail')).toBeNull();
    expect(screen.queryByTestId('recipe-not-found')).toBeNull();
  });

  it('does not crash when a price is missing: it shows the not-found state', () => {
    open('plain-salad');
    const noPrices: AppData = { ...DATA, prices: {} };
    renderWithData(<RecipeDetailScreen />, { data: noPrices, lang: 'en', state: HOUSEHOLD });
    expect(screen.getByTestId('recipe-not-found')).toBeInTheDocument();
  });
});
