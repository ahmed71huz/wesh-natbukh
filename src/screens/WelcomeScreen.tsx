/**
 * FILE: src/screens/WelcomeScreen.tsx
 * PURPOSE: The first screen: shows the brand, lets the user pick Arabic, English or Filipino, and has the Start button.
 * USED BY: AppShell (shown for the route "welcome").
 *
 * BEGINNER NOTES
 * - There is no Back button and no bottom "Next" bar here: we simply do not pass `next` to ScreenLayout.
 *   The Start button lives inside the content instead.
 * - The brand changes with the language (Arabic name or Latin name), so it is wrapped in <bdi> (bidirectional
 *   isolation). Without it the browser could reorder the words in a right-to-left sentence.
 * - Each language button has its own `lang` attribute so a screen reader pronounces "English" and the Arabic
 *   word with the correct voice (the list itself is components/LangMenu.tsx), even when the page is in the other language.
 * - `aria-pressed` marks which language button is currently on.
 */
import { useCallback } from 'react';
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { navigate } from '@/app/router';
import { LangMenu } from '@/components/LangMenu';
import { ScreenLayout } from '@/components/ScreenLayout';
import { useI18n } from '@/i18n/i18n';
import type { Lang } from '@/data/types';
import './WelcomeScreen.css';

// The languages of the site, in the order the buttons are shown.
const LANGS: readonly Lang[] = ['ar', 'en', 'fil'];

export function WelcomeScreen() {
  const { t } = useI18n();
  const { lang } = useWizard();
  const dispatch = useWizardDispatch();

  const onStart = useCallback(() => {
    dispatch({ type: 'start' });
    navigate({ name: 'meal' });
  }, [dispatch]);

  // Straight to the list of meals, without the questions.
  const onDishes = useCallback(() => {
    dispatch({ type: 'start' });
    navigate({ name: 'dishes' });
  }, [dispatch]);

  return (
    <ScreenLayout testId="screen-welcome" title={t('welcome.title')}>
      <div className="welcome">
        <p className="welcome__brand">
          <bdi>{t('app.brand')}</bdi>
        </p>
        <p className="welcome__subtitle">{t('welcome.subtitle')}</p>

        <p id="lang-label" className="welcome__lang-label">
          {t('lang.choose')}
        </p>
        <LangMenu
          labelledBy="lang-label"
          menuTestId="lang-menu"
          optionTestId={(code) => `lang-${code}`}
          value={lang}
          options={LANGS.map((code) => ({ code, lang: code, label: t(`lang.button.${code}`) }))}
          onChange={(code) => dispatch({ type: 'setLang', lang: code })}
        />

        <button type="button" className="btn-primary welcome__start" data-testid="start-button" onClick={onStart}>
          {t('welcome.start')}
        </button>
        <button type="button" className="welcome__dishes" data-testid="dishes-button" onClick={onDishes}>
          {t('welcome.dishes')}
        </button>
      </div>
    </ScreenLayout>
  );
}
