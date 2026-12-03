/**
 * FILE: src/screens/AllergiesScreen.tsx
 * PURPOSE: Step 5: "Any allergies or dislikes?" One button per allergen tag, plus the allergy reminder.
 * USED BY: AppShell (shown for the route "allergies").
 *
 * BEGINNER NOTES
 * - The tags come from useData(). While 'loading' we show a placeholder; on 'error' AppShell shows its own message.
 * - The AllergyNotice sits right under the subtitle (before the grid) so it is visible without scrolling on a phone.
 * - Choosing nothing is fine, so Next is always enabled. The screen only records choices; the recipe filtering
 *   happens elsewhere.
 */
import { useCallback } from 'react';
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { useData } from '@/app/DataContext';
import { navigate } from '@/app/router';
import { AllergyNotice } from '@/components/AllergyNotice';
import { ChoiceButton } from '@/components/ChoiceButton';
import { ChoiceGrid } from '@/components/ChoiceGrid';
import { LoadingBlock } from '@/components/LoadingBlock';
import { ScreenLayout } from '@/components/ScreenLayout';
import { useI18n } from '@/i18n/i18n';
import './AllergiesScreen.css';

export function AllergiesScreen() {
  const { t, pick } = useI18n();
  const { excludedTags } = useWizard();
  const dispatch = useWizardDispatch();
  const data = useData();

  const onToggle = useCallback((tag: string) => dispatch({ type: 'toggleAllergen', tag }), [dispatch]);
  const onNext = useCallback(() => navigate({ name: 'budget' }), []);

  return (
    <ScreenLayout
      testId="screen-allergies"
      title={t('allergies.title')}
      subtitle={t('allergies.subtitle')}
      next={{ label: t('nav.next'), onClick: onNext }}
    >
      <div className="allergies__notice">
        <AllergyNotice />
      </div>
      {data.status === 'loading' ? <LoadingBlock minHeightRem={16} /> : null}
      {data.status === 'ready' ? (
        <ChoiceGrid columns={2} labelledBy="screen-heading">
          {data.data.allergenTags.map((tag) => (
            <ChoiceButton
              key={tag.id}
              id={tag.id}
              label={pick(tag.name)}
              iconName={tag.icon}
              selected={excludedTags.includes(tag.id)}
              onToggle={onToggle}
              testId={`allergy-${tag.id}`}
            />
          ))}
        </ChoiceGrid>
      ) : null}
    </ScreenLayout>
  );
}
