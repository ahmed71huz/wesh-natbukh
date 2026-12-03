/**
 * FILE: src/screens/EquipmentScreen.tsx
 * PURPOSE: Step 4: "What equipment do you have?" Five buttons (air fryer, oven, microwave, pot, pan).
 * USED BY: AppShell (shown for the route "equipment").
 *
 * BEGINNER NOTES
 * - The list comes from useData(). While it is 'loading' we show a placeholder; on 'error' AppShell already shows
 *   its own error message, so this screen draws nothing for it.
 * - The button list is built from the data, so the screen has no hard-coded equipment names.
 * - Nothing selected is fine (zero selection allowed), so Next is always enabled.
 * - useCallback keeps `onToggle` identical between renders so the memoised ChoiceButtons are not redrawn needlessly.
 */
import { useCallback } from 'react';
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { useData } from '@/app/DataContext';
import { navigate } from '@/app/router';
import { ChoiceButton } from '@/components/ChoiceButton';
import { ChoiceGrid } from '@/components/ChoiceGrid';
import { LoadingBlock } from '@/components/LoadingBlock';
import { ScreenLayout } from '@/components/ScreenLayout';
import { useI18n } from '@/i18n/i18n';
import './EquipmentScreen.css';

export function EquipmentScreen() {
  const { t, pick } = useI18n();
  const { equipment } = useWizard();
  const dispatch = useWizardDispatch();
  const data = useData();

  // The data gives the full list; look the clicked id up in it so we only dispatch a valid equipment id.
  const list = data.status === 'ready' ? data.data.equipment : null;
  const onToggle = useCallback(
    (id: string) => {
      const item = list?.find((e) => e.id === id);
      if (item) dispatch({ type: 'toggleEquipment', id: item.id });
    },
    [dispatch, list],
  );
  const onNext = useCallback(() => navigate({ name: 'allergies' }), []);

  return (
    <ScreenLayout
      testId="screen-equipment"
      title={t('equipment.title')}
      subtitle={t('equipment.subtitle')}
      next={{ label: t('nav.next'), onClick: onNext }}
    >
      {data.status === 'loading' ? <LoadingBlock minHeightRem={16} /> : null}
      {list ? (
        <ChoiceGrid columns={2} labelledBy="screen-heading">
          {list.map((item) => (
            <ChoiceButton
              key={item.id}
              id={item.id}
              label={pick(item.name)}
              iconName={item.icon}
              selected={equipment.includes(item.id)}
              onToggle={onToggle}
              testId={`equipment-${item.id}`}
            />
          ))}
        </ChoiceGrid>
      ) : null}
    </ScreenLayout>
  );
}
