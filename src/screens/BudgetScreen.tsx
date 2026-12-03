/**
 * FILE: src/screens/BudgetScreen.tsx
 * PURPOSE: Screen 7 of the wizard: "What is your budget?" A slider plus - / + buttons (the buttons help on touch screens).
 * USED BY: AppShell (route #/budget).
 *
 * BEGINNER NOTES
 * - <input type="range"> is a native slider. Its min, max and step come from config.ts. The browser already
 *   exposes them to screen readers; we also write aria-valuemin / max / now explicitly, and aria-valuetext
 *   ("100 SAR") so the spoken value includes the currency.
 * - `--pct` is a CSS variable holding how full the slider is (0% to 100%). The CSS reads it to paint the
 *   filled part of the track. It is the only inline style in the app.
 * - The reducer clamps and snaps the value, so even a wrong number sent here cannot break the state.
 * - No cost maths here: the screen only stores the number the user chose.
 */
import type { ChangeEvent, CSSProperties } from 'react';
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { navigate } from '@/app/router';
import { useI18n } from '@/i18n/i18n';
import { BUDGET_MAX, BUDGET_MIN, BUDGET_STEP } from '@/config/config';
import { ScreenLayout } from '@/components/ScreenLayout';
import { Money } from '@/components/Money';
import { Num } from '@/components/Num';
import { MinusIcon, PlusIcon } from '@/components/UiIcons';
import './BudgetScreen.css';

export function BudgetScreen() {
  const { t } = useI18n();
  const { budget } = useWizard();
  const dispatch = useWizardDispatch();

  // How far along the slider is, as a percentage, for the filled part of the track.
  const pct = ((budget - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100;
  const sliderStyle = { '--pct': `${pct}%` } as CSSProperties;

  const onSlide = (e: ChangeEvent<HTMLInputElement>): void => {
    dispatch({ type: 'setBudget', value: Number(e.target.value) });
  };

  return (
    <ScreenLayout
      testId="screen-budget"
      title={t('budget.title')}
      subtitle={t('budget.subtitle')}
      next={{ label: t('nav.next'), onClick: () => navigate({ name: 'results' }) }}
    >
      <div className="budget">
        <p className="budget__value" data-testid="budget-value">
          <Money value={budget} precision="whole" />
        </p>
        <div className="budget__row">
          <button
            type="button"
            className="budget__button"
            data-testid="budget-minus"
            aria-label={t('budget.minus')}
            disabled={budget <= BUDGET_MIN}
            aria-disabled={budget <= BUDGET_MIN}
            onClick={() => dispatch({ type: 'setBudget', value: budget - BUDGET_STEP })}
          >
            <MinusIcon size={24} />
          </button>
          <input
            type="range"
            className="budget__slider"
            data-testid="budget-slider"
            aria-label={t('budget.slider')}
            min={BUDGET_MIN}
            max={BUDGET_MAX}
            step={BUDGET_STEP}
            value={budget}
            aria-valuemin={BUDGET_MIN}
            aria-valuemax={BUDGET_MAX}
            aria-valuenow={budget}
            aria-valuetext={`${budget} ${t('currency.sar')}`}
            style={sliderStyle}
            onChange={onSlide}
          />
          <button
            type="button"
            className="budget__button"
            data-testid="budget-plus"
            aria-label={t('budget.plus')}
            disabled={budget >= BUDGET_MAX}
            aria-disabled={budget >= BUDGET_MAX}
            onClick={() => dispatch({ type: 'setBudget', value: budget + BUDGET_STEP })}
          >
            <PlusIcon size={24} />
          </button>
        </div>
        <p className="budget__range">
          <Num value={t('budget.range', { min: BUDGET_MIN, max: BUDGET_MAX })} />
        </p>
      </div>
    </ScreenLayout>
  );
}
