/**
 * FILE: src/screens/IngredientsScreen.tsx
 * PURPOSE: Step 3: "What do you already have?" A grid of ingredient buttons grouped by category.
 * USED BY: AppShell (shown for the route "ingredients").
 *
 * BEGINNER NOTES
 * - The data comes from useData(). It has three states: 'loading' (show a placeholder), 'error' (AppShell already
 *   shows the error message instead of this screen, so we draw nothing) and 'ready' (draw the grid).
 * - Pantry staples (salt, pepper, oil, water) are assumed to be at home, so they get no button.
 * - Ingredients are split into groups by their `category`, in the fixed order of INGREDIENT_CATEGORIES.
 *   Inside a group they are sorted by the name in the current language.
 * - useMemo keeps the grouped list between renders, so toggling one button does not rebuild it.
 *   useCallback keeps `onToggle` the same function, so the memoised ChoiceButtons do not all redraw.
 * - Zero selection is allowed: Next is always enabled. This screen has no filter logic; it only records choices.
 */
import { useCallback, useMemo } from 'react';
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { useData } from '@/app/DataContext';
import { navigate } from '@/app/router';
import { ChoiceButton } from '@/components/ChoiceButton';
import { ChoiceGrid } from '@/components/ChoiceGrid';
import { LoadingBlock } from '@/components/LoadingBlock';
import { Num } from '@/components/Num';
import { ScreenLayout } from '@/components/ScreenLayout';
import { useI18n, type TranslationKey } from '@/i18n/i18n';
import { INGREDIENT_CATEGORIES, type Ingredient, type IngredientCategory } from '@/data/types';
import './IngredientsScreen.css';

// The translation key of each category title ("category.vegetables" ...).
const CATEGORY_KEYS: Record<IngredientCategory, TranslationKey> = {
  vegetables: 'category.vegetables',
  fruit: 'category.fruit',
  canned: 'category.canned',
  bakery: 'category.bakery',
  meat: 'category.meat',
  seafood: 'category.seafood',
  'dairy-eggs': 'category.dairy-eggs',
  'grains-bread': 'category.grains-bread',
  legumes: 'category.legumes',
  'nuts-seeds': 'category.nuts-seeds',
  'spices-sauces': 'category.spices-sauces',
  pantry: 'category.pantry',
  other: 'category.other',
};

interface Group {
  category: IngredientCategory;
  items: Ingredient[];
}

export function IngredientsScreen() {
  const { t, pick, lang } = useI18n();
  const { onHand } = useWizard();
  const dispatch = useWizardDispatch();
  const data = useData();

  // Build the groups once per data/language change. Empty groups are left out.
  const ingredients = data.status === 'ready' ? data.data.ingredients : null;
  const groups = useMemo<Group[]>(() => {
    if (!ingredients) return [];
    const visible = ingredients.filter((i) => !i.isStaple);
    return INGREDIENT_CATEGORIES.map((category) => ({
      category,
      items: visible
        .filter((i) => i.category === category)
        .sort((a, b) => pick(a.name).localeCompare(pick(b.name), lang)),
    })).filter((g) => g.items.length > 0);
    // `pick` changes only when the language changes, so lang is enough as a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ingredients, lang]);

  const selected = useMemo(() => new Set(onHand), [onHand]);

  const onToggle = useCallback((id: string) => dispatch({ type: 'toggleIngredient', id }), [dispatch]);
  const onNext = useCallback(() => navigate({ name: 'equipment' }), []);

  return (
    <ScreenLayout
      testId="screen-ingredients"
      title={t('ingredients.title')}
      subtitle={t('ingredients.subtitle')}
      next={{ label: t('nav.next'), onClick: onNext }}
    >
      {data.status === 'loading' ? <LoadingBlock minHeightRem={20} /> : null}
      {data.status === 'ready' ? (
        <>
          {/* The count line always exists (reserved height), so choosing never moves the page. */}
          <p className="ingredients__count" data-testid="ingredients-selected-count" role="status">
            <Num value={t('ingredients.selected', { count: onHand.length })} />
          </p>
          {groups.map((g) => {
            const headingId = `ingredient-heading-${g.category}`;
            return (
              <section
                key={g.category}
                className="ingredients__group"
                aria-labelledby={headingId}
                data-testid={`ingredient-group-${g.category}`}
              >
                <h2 id={headingId} className="ingredients__heading">
                  {t(CATEGORY_KEYS[g.category])}
                </h2>
                <ChoiceGrid columns={3} labelledBy={headingId}>
                  {g.items.map((item) => (
                    <ChoiceButton
                      key={item.id}
                      id={item.id}
                      label={pick(item.name)}
                      iconName={item.icon}
                      selected={selected.has(item.id)}
                      onToggle={onToggle}
                      testId={`ingredient-${item.id}`}
                    />
                  ))}
                </ChoiceGrid>
              </section>
            );
          })}
        </>
      ) : null}
    </ScreenLayout>
  );
}
