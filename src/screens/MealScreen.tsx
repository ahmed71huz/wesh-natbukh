/**
 * FILE: src/screens/MealScreen.tsx
 * PURPOSE: Step 1: choose one or more meal types (breakfast, lunch, dinner, snack).
 * USED BY: AppShell (shown for the route "meal").
 *
 * BEGINNER NOTES
 * - The selected meals live in the wizard state (`mealTypes`), not in this component.
 * - Each button calls onToggle(id); we dispatch `toggleMeal`. `useCallback` keeps the same function between
 *   renders so the memoised ChoiceButtons do not all redraw when one is toggled.
 * - Next is disabled until at least one meal is chosen; the hint text explains why.
 * - This screen has no cost or filter logic: it only records the choice.
 */
import { useCallback } from 'react';
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { navigate } from '@/app/router';
import { ChoiceButton } from '@/components/ChoiceButton';
import { ChoiceGrid } from '@/components/ChoiceGrid';
import { ScreenLayout } from '@/components/ScreenLayout';
import { useI18n, type TranslationKey } from '@/i18n/i18n';
import { MEAL_TYPES, type MealType } from '@/data/types';
import './MealScreen.css';

// Emoji icons for each meal type. Icon draws an emoji string as plain text.
const MEAL_ICONS: Record<MealType, string> = {
  breakfast: '🍳',
  lunch: '🍛',
  dinner: '🍲',
  snack: '🍪',
};

// Translation key for each meal label.
const MEAL_LABEL_KEYS: Record<MealType, TranslationKey> = {
  breakfast: 'meal.breakfast',
  lunch: 'meal.lunch',
  dinner: 'meal.dinner',
  snack: 'meal.snack',
};

export function MealScreen() {
  const { t } = useI18n();
  const { mealTypes } = useWizard();
  const dispatch = useWizardDispatch();

  // ChoiceButton hands back the id string; it is always one of MEAL_TYPES because we only render those.
  const onToggle = useCallback(
    (id: string) => {
      const meal = MEAL_TYPES.find((m) => m === id);
      if (meal !== undefined) dispatch({ type: 'toggleMeal', meal });
    },
    [dispatch],
  );

  const onNext = useCallback(() => navigate({ name: 'people' }), []);

  const none = mealTypes.length === 0;

  return (
    <ScreenLayout
      testId="screen-meal"
      title={t('meal.title')}
      subtitle={t('meal.subtitle')}
      next={{
        label: t('nav.next'),
        onClick: onNext,
        disabled: none,
        hint: none ? t('meal.required') : undefined,
      }}
    >
      <ChoiceGrid columns={2} labelledBy="screen-heading">
        {MEAL_TYPES.map((id) => (
          <ChoiceButton
            key={id}
            id={id}
            label={t(MEAL_LABEL_KEYS[id])}
            iconName={MEAL_ICONS[id]}
            selected={mealTypes.includes(id)}
            onToggle={onToggle}
            testId={`meal-${id}`}
          />
        ))}
      </ChoiceGrid>
    </ScreenLayout>
  );
}
