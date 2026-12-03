/**
 * FILE: src/screens/PeopleScreen.tsx
 * PURPOSE: Screen 3 of the wizard: "Who is eating?" Two steppers (adults, children) and a total.
 * USED BY: AppShell (route #/people).
 *
 * BEGINNER NOTES
 * - The numbers live in the wizard state (useWizard). A button press dispatches an action; the reducer
 *   (wizardState.ts) also clamps the value, so the limits are enforced twice (here for the disabled
 *   buttons, there for safety).
 * - Limits come from config.ts: at least MIN_ADULTS adults, at most MAX_PEOPLE people in total.
 * - The hint line is ALWAYS in the DOM with a reserved height, so the text appearing does not push the page.
 */
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { navigate } from '@/app/router';
import { useI18n } from '@/i18n/i18n';
import { MAX_PEOPLE, MIN_ADULTS } from '@/config/config';
import { ScreenLayout } from '@/components/ScreenLayout';
import { Stepper } from '@/components/Stepper';
import { Num } from '@/components/Num';
import './PeopleScreen.css';

export function PeopleScreen() {
  const { t } = useI18n();
  const { adults, children } = useWizard();
  const dispatch = useWizardDispatch();

  const total = adults + children;
  const atMax = total >= MAX_PEOPLE;
  const atMinAdults = adults <= MIN_ADULTS;

  // Which explanation (if any) to show under the steppers. "Maximum" wins when both are true.
  let hint = '';
  if (atMax) hint = t('people.max_reached', { max: MAX_PEOPLE });
  else if (atMinAdults) hint = t('people.min_adults', { min: MIN_ADULTS });

  return (
    <ScreenLayout
      testId="screen-people"
      title={t('people.title')}
      next={{ label: t('nav.next'), onClick: () => navigate({ name: 'ingredients' }) }}
    >
      <div className="people">
        <Stepper
          id="adults"
          label={t('people.adults')}
          value={adults}
          onDecrease={() => dispatch({ type: 'setAdults', value: adults - 1 })}
          onIncrease={() => dispatch({ type: 'setAdults', value: adults + 1 })}
          decreaseDisabled={atMinAdults}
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
        <p className="people__total" data-testid="people-total">
          <Num value={t('people.total', { count: total })} />
        </p>
        <p className="people__hint" data-testid="people-limit-hint" aria-live="polite">
          {hint}
        </p>
        <p className="people__note">{t('people.note')}</p>
      </div>
    </ScreenLayout>
  );
}
