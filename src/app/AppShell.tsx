/**
 * FILE: src/app/AppShell.tsx
 * PURPOSE: The frame around every screen: fixed header (back button + step text), the single <main>, and the
 *          app-wide behaviours: route guard, language attributes on <html>, scroll save/restore.
 * USED BY: App.tsx (the screens are chosen by `renderScreen`, passed in so tests can swap them).
 *
 * BEGINNER NOTES
 * - useLayoutEffect runs right after React changes the page but BEFORE the browser paints, so a scroll jump
 *   or a redirect happens without the user seeing a flash of the wrong screen.
 * - useEffect runs after paint; it is fine for things like setting document.title.
 * - Route guard: if the user reloads in the middle of the wizard, nothing is remembered (state lives in memory),
 *   so any screen other than Welcome is replaced by Welcome instead of showing empty choices.
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { goBack, navigate, saveScroll, takeScroll, useRoute, type Route } from '@/app/router';
import { useWizard } from '@/app/WizardContext';
import { useData } from '@/app/DataContext';
import { useI18n } from '@/i18n/i18n';
import { BackIcon, HomeIcon } from '@/components/UiIcons';
import './AppShell.css';

// The wizard steps shown in the header: meal = 1 ... budget = 6. Other screens show no step text.
const STEP_ROUTES: readonly Route['name'][] = ['meal', 'people', 'ingredients', 'equipment', 'allergies', 'budget'];
// Screens that need the recipe data. If loading it failed, we show the error state instead of them.
const DATA_ROUTES: readonly Route['name'][] = ['ingredients', 'equipment', 'allergies', 'results', 'recipe', 'dishes', 'dish'];

/** Friendly message with a Reload button, shown when the data could not be loaded. */
function DataErrorState() {
  const { t } = useI18n();
  return (
    <div className="error-fallback" role="alert" data-testid="data-error">
      <p>{t('error.data')}</p>
      <button type="button" className="btn-primary" data-testid="reload-button" onClick={() => window.location.reload()}>
        {t('error.reload')}
      </button>
    </div>
  );
}

export function AppShell(props: { renderScreen: (route: Route) => ReactNode }) {
  const rawRoute = useRoute();
  const wizard = useWizard();
  const data = useData();
  const { t, lang, dir } = useI18n();

  // The guard: before Start is pressed, only Welcome may be shown.
  const blocked = !wizard.started && rawRoute.name !== 'welcome';
  const route: Route = blocked ? { name: 'welcome' } : rawRoute;

  // Replace the URL too (replace = no extra history entry), so Back does not return to the blocked address.
  useLayoutEffect(() => {
    if (blocked) navigate({ name: 'welcome' }, { replace: true });
  }, [blocked]);

  // Keep <html lang>, <html dir> and the tab title in step with the chosen language.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title = t('app.title');
  }, [lang, dir, t]);

  // ---- Scroll memory for the results list -------------------------------------------------
  // While the results screen is open we remember its scroll position (passive = never blocks scrolling).
  const resultsY = useRef(0);
  const routeName = route.name;
  useEffect(() => {
    if (routeName !== 'results') return;
    const onScroll = (): void => {
      resultsY.current = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [routeName]);

  const previousName = useRef<Route['name'] | null>(null);
  useLayoutEffect(() => {
    const previous = previousName.current;
    previousName.current = routeName;
    // Leaving results for a recipe: remember where we were so Back can return there (AC-11.4).
    if (previous === 'results' && routeName === 'recipe') saveScroll('results', resultsY.current);
    // Coming back to results: restore. Anything else: start at the top.
    const saved = routeName === 'results' ? takeScroll('results') : null;
    window.scrollTo(0, saved ?? 0);
    if (routeName === 'results' && saved !== null) resultsY.current = saved;
  }, [routeName]);

  const stepIndex = STEP_ROUTES.indexOf(route.name);
  const stepText = stepIndex >= 0 ? t('nav.step', { current: stepIndex + 1, total: STEP_ROUTES.length }) : '';
  const showDataError = data.status === 'error' && DATA_ROUTES.includes(route.name);

  return (
    <div className="app-shell">
      <header className="app-header" data-testid="app-header">
        <div className="app-header__inner app-container">
          {/* The back slot always keeps its width, so nothing shifts between Welcome and the other screens. */}
          <div className="app-header__back">
            {route.name !== 'welcome' ? (
              <button type="button" className="app-header__back-button" data-testid="back-button" aria-label={t('nav.back')} onClick={goBack}>
                <BackIcon size={24} />
              </button>
            ) : null}
          </div>
          <p className="app-header__step" data-testid="step-indicator">
            {stepText}
          </p>
          {/* One press back to the first page. The choices stay in memory. */}
          {route.name !== 'welcome' ? (
            <button
              type="button"
              className="app-header__home-button"
              data-testid="home-button"
              aria-label={t('nav.home')}
              onClick={() => navigate({ name: 'welcome' })}
            >
              <HomeIcon size={24} />
            </button>
          ) : null}
        </div>
      </header>
      <main id="main" data-testid="main" className="app-main app-container">
        {showDataError ? <DataErrorState /> : props.renderScreen(route)}
      </main>
    </div>
  );
}
