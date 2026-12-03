/**
 * FILE: tests/helpers/render.tsx
 * PURPOSE: A test helper that renders a component inside the same providers the real app uses (language + wizard state).
 * USED BY: component and screen unit tests.
 *
 * Example:
 *   renderWithApp(<Money value={4.8} precision="row" />, { lang: 'en' });
 */
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { I18nProvider } from '@/i18n/i18n';
import { WizardProvider } from '@/app/WizardContext';
import type { WizardState } from '@/app/wizardState';
import type { Lang } from '@/data/types';

export interface RenderOptions {
  /** Language of the I18nProvider. Default 'ar' (the app default). */
  lang?: Lang;
  /** Starting wizard state (any fields you want to change). */
  state?: Partial<WizardState>;
}

export function renderWithApp(ui: ReactElement, options: RenderOptions = {}) {
  const { lang = 'ar', state } = options;
  return render(
    <I18nProvider lang={lang}>
      <WizardProvider initial={state}>{ui}</WizardProvider>
    </I18nProvider>,
  );
}
