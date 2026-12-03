// @vitest-environment jsdom
/**
 * FILE: tests/unit/welcomeMeal.test.tsx
 * PURPOSE: Checks the Welcome screen (Start, language buttons) and the Meal screen (toggle, Next rules).
 * USED BY: `npm run test`.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WizardProvider, useWizard } from '@/app/WizardContext';
import { useRoute } from '@/app/router';
import { I18nProvider } from '@/i18n/i18n';
import { MealScreen } from '@/screens/MealScreen';
import { WelcomeScreen } from '@/screens/WelcomeScreen';
import { renderWithApp } from '../helpers/render';

// A small stand-in for AppShell: it feeds the wizard's language into I18nProvider
// and shows the language state and the current route so the tests can read them.
function LangBridge({ children }: { children: ReactNode }) {
  const { lang, started, mealTypes } = useWizard();
  const route = useRoute();
  return (
    <I18nProvider lang={lang}>
      <p data-testid="probe-lang">{lang}</p>
      <p data-testid="probe-started">{String(started)}</p>
      <p data-testid="probe-meals">{mealTypes.join(',')}</p>
      <p data-testid="probe-route">{route.name}</p>
      {children}
    </I18nProvider>
  );
}

function renderWizard(ui: ReactNode) {
  return render(
    <WizardProvider>
      <LangBridge>{ui}</LangBridge>
    </WizardProvider>,
  );
}

beforeEach(() => {
  window.history.replaceState({ idx: 0 }, '', '#/');
});
afterEach(() => {
  cleanup();
});

describe('WelcomeScreen', () => {
  it('has no Back button and no Next bar, and shows the brand in a <bdi>', () => {
    renderWizard(<WelcomeScreen />);
    expect(screen.getByTestId('screen-welcome')).toBeInTheDocument();
    expect(screen.queryByTestId('next-button')).not.toBeInTheDocument();
    expect(screen.getByText('وش نطبخ؟').tagName).toBe('BDI');
  });

  it('Start dispatches start and navigates to meal', () => {
    renderWizard(<WelcomeScreen />);
    expect(screen.getByTestId('probe-started')).toHaveTextContent('false');
    fireEvent.click(screen.getByTestId('start-button'));
    expect(screen.getByTestId('probe-started')).toHaveTextContent('true');
    expect(window.location.hash).toBe('#/meal');
    expect(screen.getByTestId('probe-route')).toHaveTextContent('meal');
  });

  it('clicking lang-en shows English strings and sets the language state to en', () => {
    renderWizard(<WelcomeScreen />);
    expect(screen.getByTestId('screen-heading')).toHaveTextContent('أهلاً بك');
    expect(screen.getByTestId('lang-ar')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('lang-en')).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByTestId('lang-en'));

    expect(screen.getByTestId('probe-lang')).toHaveTextContent('en');
    expect(screen.getByTestId('screen-heading')).toHaveTextContent('Welcome');
    expect(screen.getByTestId('start-button')).toHaveTextContent('Start');
    expect(screen.getByTestId('lang-en')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('lang-ar')).toHaveAttribute('aria-pressed', 'false');
  });

  it('each language button has its own lang attribute inside a labelled group', () => {
    renderWizard(<WelcomeScreen />);
    expect(screen.getByTestId('lang-ar')).toHaveAttribute('lang', 'ar');
    expect(screen.getByTestId('lang-en')).toHaveAttribute('lang', 'en');
    const group = screen.getByRole('group', { name: 'اختر لغتك' });
    expect(group).toContainElement(screen.getByTestId('lang-en'));
  });
});

describe('MealScreen', () => {
  it('renders four meal buttons with the contract icons, all unpressed', () => {
    renderWithApp(<MealScreen />, { lang: 'en' });
    const expected: Record<string, string> = {
      'meal-breakfast': '🍳',
      'meal-lunch': '🍛',
      'meal-dinner': '🍲',
      'meal-snack': '🍪',
    };
    for (const [testId, emoji] of Object.entries(expected)) {
      const button = screen.getByTestId(testId);
      expect(button).toHaveAttribute('aria-pressed', 'false');
      expect(button).toHaveTextContent(emoji);
    }
    expect(screen.getByTestId('meal-lunch')).toHaveTextContent('Lunch');
  });

  it('Next is disabled with the hint at zero selections, enabled after one click', () => {
    renderWizard(<MealScreen />);
    expect(screen.getByTestId('next-button')).toBeDisabled();
    expect(screen.getByTestId('next-hint')).toHaveTextContent('اختر نوع وجبة واحداً على الأقل للمتابعة.');

    fireEvent.click(screen.getByTestId('meal-lunch'));

    expect(screen.getByTestId('meal-lunch')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('probe-meals')).toHaveTextContent('lunch');
    expect(screen.getByTestId('next-button')).toBeEnabled();
    expect(screen.getByTestId('next-hint')).toBeEmptyDOMElement();
  });

  it('clicking a selected meal again turns it off and disables Next', () => {
    renderWizard(<MealScreen />);
    fireEvent.click(screen.getByTestId('meal-snack'));
    fireEvent.click(screen.getByTestId('meal-snack'));
    expect(screen.getByTestId('meal-snack')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('next-button')).toBeDisabled();
  });

  it('Next navigates to people', () => {
    renderWizard(<MealScreen />);
    fireEvent.click(screen.getByTestId('meal-dinner'));
    fireEvent.click(screen.getByTestId('next-button'));
    expect(window.location.hash).toBe('#/people');
  });
});
