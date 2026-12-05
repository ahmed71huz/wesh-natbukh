/**
 * FILE: src/components/DishExtras.tsx
 * PURPOSE: The top part of a meal opened from the "specific meal" list: how many people, and what the meal contains.
 * USED BY: RecipeDetailScreen (route #/dish/<id>).
 *
 * BEGINNER NOTES
 * - This path skips the people and allergy questions, so we ask for the people here and always SHOW the allergen tags.
 * - Allergies chosen earlier are still remembered: if the meal has one of them we show a warning first.
 * - The same limits as the People screen apply; the reducer in wizardState.ts also enforces them.
 */
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { useI18n } from '@/i18n/i18n';
import { MAX_PEOPLE, MIN_ADULTS } from '@/config/config';
import { Stepper } from './Stepper';

export function DishExtras({ allergenNames, excludedNames }: { allergenNames: string[]; excludedNames: string[] }) {
  const { t } = useI18n();
  const { adults, children } = useWizard();
  const dispatch = useWizardDispatch();
  const atMax = adults + children >= MAX_PEOPLE;

  return (
    <>
      {excludedNames.length > 0 ? (
        <p className="recipe-detail__warning" role="alert" data-testid="dish-excluded-warning">
          {t('dishes.excluded')}: {excludedNames.join(t('dishes.separator'))}
        </p>
      ) : null}
      <p className="recipe-detail__contains" data-testid="dish-allergens">
        {allergenNames.length > 0 ? `${t('dishes.contains')}: ${allergenNames.join(t('dishes.separator'))}` : t('dishes.no_tags')}
      </p>
      <Stepper
        id="adults"
        label={t('people.adults')}
        value={adults}
        onDecrease={() => dispatch({ type: 'setAdults', value: adults - 1 })}
        onIncrease={() => dispatch({ type: 'setAdults', value: adults + 1 })}
        decreaseDisabled={adults <= MIN_ADULTS}
        increaseDisabled={atMax}
        decreaseLabel={t('people.adults_minus')}
        increaseLabel={t('people.adults_plus')}
      />
      <Stepper
        id="children"
        label={t('people.children')}
        value={children}
        onDecrease={() => dispatch({ type: 'setChildren', value: children - 1 })}
        onIncrease={() => dispatch({ type: 'setChildren', value: children + 1 })}
        decreaseDisabled={children <= 0}
        increaseDisabled={atMax}
        decreaseLabel={t('people.children_minus')}
        increaseLabel={t('people.children_plus')}
      />
    </>
  );
}
