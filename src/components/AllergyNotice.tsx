/**
 * FILE: src/components/AllergyNotice.tsx
 * PURPOSE: The standard reminder "Always check the product label if you have an allergy."
 * USED BY: AllergiesScreen, ResultsScreen, RecipeDetailScreen.
 *
 * BEGINNER NOTE: `role="note"` marks it as side information (not an alert), so screen readers do not interrupt.
 */
import { useI18n } from '@/i18n/i18n';
import './AllergyNotice.css';

export function AllergyNotice() {
  const { t } = useI18n();
  return (
    <p className="allergy-notice" role="note" data-testid="allergy-notice">
      {t('notice.allergy')}
    </p>
  );
}
