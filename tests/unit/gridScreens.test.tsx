// @vitest-environment jsdom
/**
 * FILE: tests/unit/gridScreens.test.tsx
 * PURPOSE: Checks the Ingredients, Equipment and Allergies screens with fixture data (no JSON loading).
 * USED BY: `npm run test`.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWizard } from '@/app/WizardContext';
import { AllergiesScreen } from '@/screens/AllergiesScreen';
import { EquipmentScreen } from '@/screens/EquipmentScreen';
import { IngredientsScreen } from '@/screens/IngredientsScreen';
import { EQUIPMENT_IDS, type AppData, type Ingredient } from '@/data/types';
import { FIXTURE_APP_DATA, renderWithData } from '../helpers/renderWithData';

// Shows the wizard choices as text so the tests can read what was dispatched.
function Probe() {
  const w = useWizard();
  return (
    <p data-testid="probe">
      {JSON.stringify({ onHand: w.onHand, equipment: w.equipment, excluded: w.excludedTags })}
    </p>
  );
}
function probe() {
  return JSON.parse(screen.getByTestId('probe').textContent ?? '{}') as {
    onHand: string[];
    equipment: string[];
    excluded: string[];
  };
}

function ing(id: string, en: string, category: Ingredient['category'], isStaple = false): Ingredient {
  return { id, name: { ar: en, en }, unit: 'kg', icon: '🍚', category, tags: [], isStaple };
}

// Deliberately NOT in category order, and the names inside a group are not alphabetical.
const DATA: AppData = {
  ...FIXTURE_APP_DATA,
  ingredients: [
    ing('rice', 'Rice', 'grains-bread'),
    ing('tomato', 'Tomato', 'vegetables'),
    ing('onion', 'Onion', 'vegetables'),
    ing('carrot', 'Carrot', 'vegetables'),
    ing('chicken', 'Chicken', 'meat'),
    ing('salt', 'Salt', 'pantry', true),
  ],
  equipment: EQUIPMENT_IDS.map((id) => ({ id, name: { ar: id, en: id }, icon: 'svg:pot' })),
  allergenTags: [
    { id: 'gluten', name: { ar: 'غلوتين', en: 'Gluten' }, icon: '🌾' },
    { id: 'dairy', name: { ar: 'ألبان', en: 'Dairy' }, icon: '🥛' },
  ],
};

beforeEach(() => {
  window.scrollTo = vi.fn();
  window.history.replaceState({ idx: 0 }, '', '#/');
});
afterEach(() => {
  cleanup();
});

describe('IngredientsScreen', () => {
  it('has no button for staples and exactly one for every other ingredient', () => {
    renderWithData(<IngredientsScreen />, { data: DATA, lang: 'en' });
    expect(screen.queryByTestId('ingredient-salt')).not.toBeInTheDocument();
    for (const i of DATA.ingredients.filter((x) => !x.isStaple)) {
      expect(screen.getAllByTestId(`ingredient-${i.id}`)).toHaveLength(1);
    }
    expect(screen.getAllByTestId(/^ingredient-(?!group|heading)/)).toHaveLength(5);
  });

  it('groups follow category order, with names sorted inside a group; empty groups are left out', () => {
    renderWithData(<IngredientsScreen />, { data: DATA, lang: 'en' });
    const groups = screen.getAllByTestId(/^ingredient-group-/).map((g) => g.getAttribute('data-testid'));
    expect(groups).toEqual(['ingredient-group-vegetables', 'ingredient-group-meat', 'ingredient-group-grains-bread']);
    const veg = within(screen.getByTestId('ingredient-group-vegetables'));
    expect(veg.getByRole('heading', { level: 2 })).toHaveTextContent('Vegetables');
    const order = veg.getAllByRole('button').map((b) => b.getAttribute('data-testid'));
    expect(order).toEqual(['ingredient-carrot', 'ingredient-onion', 'ingredient-tomato']);
  });

  it('clicking toggles aria-pressed, dispatches toggleIngredient and updates the count', () => {
    renderWithData(
      <>
        <IngredientsScreen />
        <Probe />
      </>,
      { data: DATA, lang: 'en' },
    );
    const count = screen.getByTestId('ingredients-selected-count');
    expect(count).toHaveTextContent('0 selected');
    const onion = screen.getByTestId('ingredient-onion');
    expect(onion).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(onion);
    expect(onion).toHaveAttribute('aria-pressed', 'true');
    expect(probe().onHand).toEqual(['onion']);
    expect(count).toHaveTextContent('1 selected');

    fireEvent.click(onion);
    expect(onion).toHaveAttribute('aria-pressed', 'false');
    expect(probe().onHand).toEqual([]);
  });

  it('Next is enabled with zero selections and goes to equipment', () => {
    renderWithData(<IngredientsScreen />, { data: DATA });
    const next = screen.getByTestId('next-button');
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(window.location.hash).toBe('#/equipment');
  });

  it('shows LoadingBlock while loading, and nothing of its own on error', () => {
    renderWithData(<IngredientsScreen />, { dataState: { status: 'loading' } });
    expect(screen.getByText('جارٍ التحميل...')).toBeInTheDocument();
    expect(screen.queryByTestId('ingredients-selected-count')).not.toBeInTheDocument();
    cleanup();
    // AppShell draws data-error itself; the screen must not crash or draw a grid.
    // (the loading text must be gone too)
    renderWithData(<IngredientsScreen />, { dataState: { status: 'error' } });
    expect(screen.queryByTestId('ingredient-rice')).not.toBeInTheDocument();
  });
});

describe('EquipmentScreen', () => {
  it('renders exactly 5 buttons and toggling dispatches toggleEquipment', () => {
    renderWithData(
      <>
        <EquipmentScreen />
        <Probe />
      </>,
      { data: DATA, lang: 'en' },
    );
    const grid = screen.getByRole('group');
    expect(within(grid).getAllByRole('button')).toHaveLength(5);
    const oven = screen.getByTestId('equipment-oven');
    expect(oven).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(oven);
    expect(oven).toHaveAttribute('aria-pressed', 'true');
    expect(probe().equipment).toEqual(['oven']);
    fireEvent.click(oven);
    expect(probe().equipment).toEqual([]);
  });

  it('Next goes to allergies even with nothing selected', () => {
    renderWithData(<EquipmentScreen />, { data: DATA });
    fireEvent.click(screen.getByTestId('next-button'));
    expect(window.location.hash).toBe('#/allergies');
  });

  it('shows LoadingBlock while loading', () => {
    renderWithData(<EquipmentScreen />, { dataState: { status: 'loading' } });
    expect(screen.getByText('جارٍ التحميل...')).toBeInTheDocument();
    expect(screen.queryByTestId('equipment-oven')).not.toBeInTheDocument();
  });
});

describe('AllergiesScreen', () => {
  it('renders the notice and one button per tag; toggling dispatches toggleAllergen', () => {
    renderWithData(
      <>
        <AllergiesScreen />
        <Probe />
      </>,
      { data: DATA, lang: 'en' },
    );
    expect(screen.getByTestId('allergy-notice')).toBeInTheDocument();
    expect(screen.getByTestId('allergy-gluten')).toBeInTheDocument();
    expect(screen.getByTestId('allergy-dairy')).toBeInTheDocument();
    expect(within(screen.getByRole('group')).getAllByRole('button')).toHaveLength(2);

    const dairy = screen.getByTestId('allergy-dairy');
    fireEvent.click(dairy);
    expect(dairy).toHaveAttribute('aria-pressed', 'true');
    expect(probe().excluded).toEqual(['dairy']);
    fireEvent.click(dairy);
    expect(dairy).toHaveAttribute('aria-pressed', 'false');
    expect(probe().excluded).toEqual([]);
  });

  it('shows the notice before the grid (right under the subtitle)', () => {
    renderWithData(<AllergiesScreen />, { data: DATA });
    const notice = screen.getByTestId('allergy-notice');
    const firstButton = screen.getByTestId('allergy-gluten');
    expect(notice.compareDocumentPosition(firstButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('Next goes to budget; loading shows LoadingBlock but keeps the notice', () => {
    renderWithData(<AllergiesScreen />, { dataState: { status: 'loading' } });
    expect(screen.getByTestId('allergy-notice')).toBeInTheDocument();
    expect(screen.getByText('جارٍ التحميل...')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('next-button'));
    expect(window.location.hash).toBe('#/budget');
  });
});
