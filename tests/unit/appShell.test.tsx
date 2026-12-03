// @vitest-environment jsdom
/**
 * FILE: tests/unit/appShell.test.tsx
 * PURPOSE: Checks AppShell (route guard, header, single <main>, language attributes, data error state, scroll)
 *          and DataProvider. Uses tiny stub screens, so it does not depend on the real screen files.
 * USED BY: `npm run test`.
 */
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { AppShell } from '@/app/AppShell';
import { DataProvider, useData, type DataState } from '@/app/DataContext';
import { WizardProvider, useWizard, useWizardDispatch } from '@/app/WizardContext';
import { navigate, saveScroll, takeScroll, type Route } from '@/app/router';
import type { WizardState } from '@/app/wizardState';
import { I18nProvider } from '@/i18n/i18n';
import { FIXTURE_APP_DATA } from '../helpers/renderWithData';
import { makeReadyState } from '@/app/DataContext';

// A stub screen: shows the route name and has a button that switches the language.
function renderStub(route: Route): ReactNode {
  return <StubScreen name={route.name === 'recipe' ? `recipe:${route.id}` : route.name} />;
}
function StubScreen({ name }: { name: string }) {
  const dispatch = useWizardDispatch();
  return (
    <section data-testid={`screen-${name}`}>
      <h1>{name}</h1>
      <button type="button" data-testid="to-en" onClick={() => dispatch({ type: 'setLang', lang: 'en' })}>
        en
      </button>
    </section>
  );
}

// Same provider order as App.tsx, but with the stub screens.
function LanguageLayer({ children }: { children: ReactNode }) {
  const { lang } = useWizard();
  return <I18nProvider lang={lang}>{children}</I18nProvider>;
}
function Harness(props: { state?: Partial<WizardState>; data?: DataState }) {
  return (
    <WizardProvider initial={props.state}>
      <LanguageLayer>
        <DataProvider value={props.data ?? makeReadyState(FIXTURE_APP_DATA)}>
          <AppShell renderScreen={renderStub} />
        </DataProvider>
      </LanguageLayer>
    </WizardProvider>
  );
}

beforeEach(() => {
  window.history.replaceState({ idx: 0 }, '', '#/');
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; // jsdom does not implement scrolling
});
afterEach(() => {
  cleanup();
});

describe('AppShell', () => {
  it('replaces a guarded route with welcome when the wizard was not started', async () => {
    window.history.replaceState({ idx: 0 }, '', '#/budget');
    render(<Harness state={{ started: false }} />);
    expect(screen.getByTestId('screen-welcome')).toBeInTheDocument();
    await waitFor(() => expect(window.location.hash).toBe('#/'));
  });

  it('keeps the route when the wizard was started', () => {
    window.history.replaceState({ idx: 0 }, '', '#/budget');
    render(<Harness state={{ started: true }} />);
    expect(screen.getByTestId('screen-budget')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/budget');
  });

  it('shows the back button on meal but not on welcome, and the header slot stays', () => {
    render(<Harness state={{ started: true }} />);
    expect(screen.getByTestId('app-header')).toBeInTheDocument();
    expect(screen.queryByTestId('back-button')).toBeNull();
    act(() => navigate({ name: 'meal' }));
    expect(screen.getByTestId('back-button')).toHaveAccessibleName('رجوع');
    expect(screen.getByTestId('step-indicator')).toHaveTextContent('1');
  });

  it('keeps an empty step-indicator element on welcome and on results', () => {
    render(<Harness state={{ started: true }} />);
    expect(screen.getByTestId('step-indicator')).toBeEmptyDOMElement();
    act(() => navigate({ name: 'results' }));
    expect(screen.getByTestId('step-indicator')).toBeEmptyDOMElement();
  });

  it('has exactly one <main>', () => {
    const { container } = render(<Harness />);
    expect(container.querySelectorAll('main')).toHaveLength(1);
    expect(screen.getByTestId('main')).toHaveAttribute('id', 'main');
  });

  it('updates html lang, dir and title when the language changes', async () => {
    render(<Harness />);
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    fireEvent.click(screen.getByTestId('to-en'));
    await waitFor(() => expect(document.documentElement.lang).toBe('en'));
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.title).toContain('Wesh Natbukh');
    expect(document.title).toContain('cook');
  });

  it('shows data-error with a reload button for data screens when loading failed', () => {
    window.history.replaceState({ idx: 0 }, '', '#/ingredients');
    render(<Harness state={{ started: true }} data={{ status: 'error' }} />);
    expect(screen.getByTestId('data-error')).toBeInTheDocument();
    expect(screen.getByTestId('reload-button')).toBeInTheDocument();
  });

  it('does not show data-error on welcome even when loading failed', () => {
    render(<Harness data={{ status: 'error' }} />);
    expect(screen.queryByTestId('data-error')).toBeNull();
    expect(screen.getByTestId('screen-welcome')).toBeInTheDocument();
  });

  it('scrolls to top on a normal navigation and restores the saved results position', () => {
    const scrollTo = vi.mocked(window.scrollTo);
    window.history.replaceState({ idx: 0 }, '', '#/recipe/mujaddara');
    saveScroll('results', 420);
    render(<Harness state={{ started: true }} />);
    scrollTo.mockClear();
    act(() => navigate({ name: 'results' }));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 420);
    expect(takeScroll('results')).toBeNull(); // taken once
    act(() => navigate({ name: 'budget' }));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });
});

describe('DataProvider', () => {
  function Probe() {
    const state = useData();
    return <p data-testid="status">{state.status === 'ready' ? `ready:${state.ingredientById.size}` : state.status}</p>;
  }

  it('shares a given value without loading', () => {
    render(
      <DataProvider value={makeReadyState(FIXTURE_APP_DATA)}>
        <Probe />
      </DataProvider>,
    );
    expect(screen.getByTestId('status')).toHaveTextContent('ready:2');
  });

  it('loads the real data after the first paint', async () => {
    render(
      <DataProvider>
        <Probe />
      </DataProvider>,
    );
    expect(screen.getByTestId('status')).toHaveTextContent('loading');
    await waitFor(() => expect(screen.getByTestId('status').textContent).toMatch(/^ready:\d+$/));
  });
});
