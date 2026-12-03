// @vitest-environment jsdom
/**
 * FILE: tests/unit/results.test.tsx
 * PURPOSE: Checks the Results screen with hand-made data: order, exact costs, have-everything, notices, empty state.
 * USED BY: `npm run test`.
 *
 * Known numbers (fixtures): rice 8 SAR/kg, milk 6 SAR/litre, chicken 10 SAR/kg. With 2 adults:
 *   rice-dish    = 0.4 kg rice               = 3.2 SAR
 *   rice-pudding = 0.2 kg rice + 0.5 L milk  = 1.6 + 3 = 4.6 SAR
 *   chicken-stew = 0.6 kg chicken            = 6 SAR
 */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithData, FIXTURE_APP_DATA } from '../helpers/renderWithData';
import { FIXTURE_RECIPES } from '../fixtures/recipes';
import { FIXTURE_PRICES, price } from '../fixtures/prices';
import { ResultsScreen } from '@/screens/ResultsScreen';
import type { AppData, PriceMap } from '@/data/types';
import type { WizardState } from '@/app/wizardState';

beforeEach(() => {
  window.scrollTo = vi.fn();
  window.location.hash = '';
});

afterEach(() => {
  cleanup();
});

const DATA: AppData = { ...FIXTURE_APP_DATA, recipes: FIXTURE_RECIPES, prices: FIXTURE_PRICES };

// Lunch + dinner with a pot: matches rice-dish, rice-pudding and chicken-stew only.
const BASE: Partial<WizardState> = {
  started: true,
  mealTypes: ['lunch', 'dinner'],
  adults: 2,
  children: 0,
  onHand: [],
  equipment: ['pot'],
  excludedTags: [],
  budget: 100,
};

function cardIds(): string[] {
  return screen.getAllByTestId(/^recipe-card-/).map((el) => el.getAttribute('data-testid')?.replace('recipe-card-', '') ?? '');
}

function costOf(id: string): HTMLElement {
  const card = screen.getByTestId(`recipe-card-${id}`);
  const cost = card.querySelector<HTMLElement>('[data-testid="card-cost"]');
  if (!cost) throw new Error(`no card-cost in ${id}`);
  return cost;
}

describe('ResultsScreen list', () => {
  it('orders by missing cost, cheapest first, and shows the count', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: BASE });
    expect(cardIds()).toEqual(['rice-dish', 'rice-pudding', 'chicken-stew']);
    expect(screen.getByTestId('results-count')).toHaveTextContent('Results: 3');
    expect(screen.getByTestId('results-list')).toBeInTheDocument();
  });

  it('puts the exact unrounded missing cost in data-cost and the rounded one in the text', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: BASE });
    expect(Number(costOf('rice-dish').dataset.cost)).toBeCloseTo(3.2, 9);
    expect(Number(costOf('rice-pudding').dataset.cost)).toBeCloseTo(4.6, 9);
    expect(Number(costOf('chicken-stew').dataset.cost)).toBeCloseTo(6, 9);
    expect(costOf('rice-dish')).toHaveTextContent('3 SAR');
    expect(costOf('rice-pudding')).toHaveTextContent('5 SAR');
  });

  it('shows the card name, the meal labels and a link to the recipe route', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: BASE });
    const card = screen.getByTestId('recipe-card-rice-dish');
    expect(card.tagName).toBe('A');
    expect(card).toHaveAttribute('href', '#/recipe/rice-dish');
    expect(card.querySelector('[data-testid="card-name"]')).toHaveTextContent('Rice dish');
    expect(card.querySelector('[data-testid="card-meals"]')).toHaveTextContent('Lunch · Dinner');
  });

  it('labels the cost as approximate in English and in Arabic', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: BASE });
    expect(screen.getByTestId('recipe-card-rice-dish')).toHaveTextContent(/approximate/i);
    cleanup();
    renderWithData(<ResultsScreen />, { lang: 'ar', data: DATA, state: BASE });
    expect(screen.getByTestId('recipe-card-rice-dish')).toHaveTextContent('التقريبية');
  });

  it('shows "have everything" and 0 when the only priced ingredient is on hand', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: { ...BASE, onHand: ['rice'] } });
    const card = screen.getByTestId('recipe-card-rice-dish');
    expect(card.querySelector('[data-testid="card-have-everything"]')).toHaveTextContent('You have everything');
    expect(Number(costOf('rice-dish').dataset.cost)).toBe(0);
    expect(costOf('rice-dish')).toHaveTextContent('0 SAR');
    // A recipe that still needs milk does not claim "have everything".
    expect(screen.getByTestId('recipe-card-rice-pudding').querySelector('[data-testid="card-have-everything"]')).toBeNull();
  });

  it('compares the budget with the MISSING cost only (equal passes)', () => {
    // Rice on hand: pudding only needs milk = 3.00 SAR. Budget 3 lets it in; chicken (6) stays out.
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: { ...BASE, onHand: ['rice'], budget: 3 } });
    expect(cardIds()).toEqual(['rice-dish', 'rice-pudding']);
    expect(Number(costOf('rice-pudding').dataset.cost)).toBeCloseTo(3, 9);
  });

  it('counts a child as half a portion (1 adult + 2 children = 2 portions)', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: { ...BASE, adults: 1, children: 2 } });
    // 2 portions of 200 g rice = 0.4 kg x 8 = 3.2, the same as 2 adults.
    expect(Number(costOf('rice-dish').dataset.cost)).toBeCloseTo(3.2, 9);
  });

  it('never prices staples: salt has no price and the list still renders', () => {
    expect(FIXTURE_PRICES['salt']).toBeUndefined();
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: BASE });
    // rice-dish lists salt, yet its cost is rice only.
    expect(Number(costOf('rice-dish').dataset.cost)).toBeCloseTo(3.2, 9);
  });

  it('removes allergen recipes even when the user has the ingredient on hand', () => {
    renderWithData(<ResultsScreen />, {
      lang: 'en',
      data: DATA,
      state: { ...BASE, onHand: ['milk', 'rice'], excludedTags: ['dairy'] },
    });
    expect(cardIds()).toEqual(['rice-dish', 'chicken-stew']);
  });

  it('shows the prices-updated date and the allergy notice', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: BASE });
    expect(screen.getByTestId('prices-updated')).toHaveTextContent('Prices last updated: 23 November 2026');
    expect(screen.getByTestId('allergy-notice')).toBeInTheDocument();
  });
});

describe('ResultsScreen sample prices notice', () => {
  it('is hidden when no price needs review', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: BASE });
    expect(screen.queryByTestId('sample-prices-notice')).toBeNull();
  });

  it('is visible when one price has needs_review: true', () => {
    const prices: PriceMap = { ...FIXTURE_PRICES, rice: price('rice', 'kg', 8, true) };
    renderWithData(<ResultsScreen />, { lang: 'en', data: { ...DATA, prices }, state: BASE });
    expect(screen.getByTestId('sample-prices-notice')).toHaveTextContent('Sample prices, not final.');
  });
});

describe('ResultsScreen empty state', () => {
  const EMPTY: Partial<WizardState> = { ...BASE, budget: 1 };

  it('shows the message, the button, the allergy notice and zero cards', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: EMPTY });
    expect(screen.getByTestId('results-empty')).toHaveTextContent('No meals match your choices');
    expect(screen.getByTestId('results-empty')).toHaveTextContent('Try a bigger budget');
    expect(screen.getByTestId('change-choices-button')).toHaveTextContent('Change budget or choices');
    expect(screen.getByTestId('allergy-notice')).toBeInTheDocument();
    expect(screen.queryAllByTestId(/^recipe-card-/)).toHaveLength(0);
    expect(screen.queryByTestId('results-list')).toBeNull();
  });

  it('navigates to #/budget when the button is clicked', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', data: DATA, state: EMPTY });
    fireEvent.click(screen.getByTestId('change-choices-button'));
    expect(window.location.hash).toBe('#/budget');
  });
});

describe('ResultsScreen data states', () => {
  it('shows the loading block (and no cards) while loading', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', dataState: { status: 'loading' }, state: BASE });
    expect(screen.getByRole('status')).toHaveTextContent('Loading...');
    expect(screen.queryByTestId('results-empty')).toBeNull();
    expect(screen.queryByTestId('results-list')).toBeNull();
  });

  it('renders no list, no empty state and no data-error of its own on error', () => {
    renderWithData(<ResultsScreen />, { lang: 'en', dataState: { status: 'error' }, state: BASE });
    expect(screen.queryByTestId('data-error')).toBeNull();
    expect(screen.queryByTestId('results-empty')).toBeNull();
    expect(screen.queryByTestId('results-list')).toBeNull();
    expect(screen.getByTestId('screen-results')).toBeInTheDocument();
  });
});
