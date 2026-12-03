// @vitest-environment jsdom
/**
 * FILE: tests/unit/router.test.tsx
 * PURPOSE: Checks the hash router (parse, hash round-trip, parents, navigate, goBack, Link) and the wizard context hooks.
 * USED BY: `npm run test`.
 */
import '@testing-library/jest-dom/vitest'; // makes the matcher types (toHaveTextContent...) visible to TypeScript
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Link,
  goBack,
  hasNavigated,
  navigate,
  parentRoute,
  parseRoute,
  routeToHash,
  saveScroll,
  takeScroll,
  useRoute,
  type Route,
} from '@/app/router';
import { WizardProvider, useWizard, useWizardDispatch } from '@/app/WizardContext';

const ALL_ROUTES: Route[] = [
  { name: 'welcome' }, { name: 'meal' }, { name: 'people' }, { name: 'ingredients' },
  { name: 'equipment' }, { name: 'allergies' }, { name: 'budget' }, { name: 'results' },
  { name: 'recipe', id: 'mujaddara' },
];

function RouteName() {
  const route = useRoute();
  return <p data-testid="route">{route.name === 'recipe' ? `recipe:${route.id}` : route.name}</p>;
}

beforeEach(() => {
  window.history.replaceState({ idx: 0 }, '', '#/');
});
afterEach(() => {
  cleanup(); // unmount what each test rendered (vitest has no globals, so this is not automatic)
  vi.restoreAllMocks();
});

describe('parseRoute', () => {
  it('falls back to welcome for empty, root, unknown and unsafe input', () => {
    for (const h of ['', '#', '#/', '#/zzz', '#/recipe/<script>', '#/recipe/', '#/meal/x', 'garbage']) {
      expect(parseRoute(h)).toEqual({ name: 'welcome' });
    }
  });
  it('rejects a recipe id that is too long', () => {
    expect(parseRoute(`#/recipe/${'a'.repeat(61)}`)).toEqual({ name: 'welcome' });
  });
  it('parses a recipe id', () => {
    expect(parseRoute('#/recipe/mujaddara')).toEqual({ name: 'recipe', id: 'mujaddara' });
  });
});

describe('routeToHash and parentRoute', () => {
  it('round-trips every route', () => {
    for (const r of ALL_ROUTES) expect(parseRoute(routeToHash(r))).toEqual(r);
    expect(routeToHash({ name: 'meal' })).toBe('#/meal');
    expect(routeToHash({ name: 'recipe', id: 'mujaddara' })).toBe('#/recipe/mujaddara');
  });
  it('matches the ARCHITECTURE parent table', () => {
    const parents = ALL_ROUTES.map((r) => parentRoute(r)?.name ?? null);
    expect(parents).toEqual([
      null, 'welcome', 'meal', 'people', 'ingredients', 'equipment', 'allergies', 'budget', 'results',
    ]);
  });
});

describe('navigate, useRoute and goBack', () => {
  it('navigate pushes an entry and useRoute updates', () => {
    render(<RouteName />);
    expect(screen.getByTestId('route')).toHaveTextContent('welcome');
    const before = window.history.length;
    act(() => navigate({ name: 'meal' }));
    expect(window.location.hash).toBe('#/meal');
    expect(window.history.length).toBe(before + 1);
    expect(window.history.state).toEqual({ idx: 1 });
    expect(screen.getByTestId('route')).toHaveTextContent('meal');
  });

  it('navigate with replace keeps the entry count and idx', () => {
    render(<RouteName />);
    const before = window.history.length;
    act(() => navigate({ name: 'people' }, { replace: true }));
    expect(window.history.length).toBe(before);
    expect(window.history.state).toEqual({ idx: 0 });
    expect(screen.getByTestId('route')).toHaveTextContent('people');
  });

  it('goBack with idx 0 replaces with the parent instead of leaving', () => {
    window.history.replaceState({ idx: 0 }, '', '#/people');
    render(<RouteName />);
    const before = window.history.length;
    act(() => goBack());
    expect(window.location.hash).toBe('#/meal');
    expect(window.history.length).toBe(before);
    expect(screen.getByTestId('route')).toHaveTextContent('meal');
  });

  it('goBack on welcome with idx 0 does nothing', () => {
    render(<RouteName />);
    act(() => goBack());
    expect(window.location.hash).toBe('#/');
  });

  it('goBack with idx > 0 uses history.back()', async () => {
    render(<RouteName />);
    act(() => navigate({ name: 'meal' }));
    const back = vi.spyOn(window.history, 'back');
    act(() => goBack());
    expect(back).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByTestId('route')).toHaveTextContent('welcome'));
  });
});

describe('hasNavigated', () => {
  it('is false until the first navigate()', async () => {
    vi.resetModules();
    const fresh = await import('@/app/router');
    expect(fresh.hasNavigated()).toBe(false);
    fresh.navigate({ name: 'meal' });
    expect(fresh.hasNavigated()).toBe(true);
  });
  it('is true after any navigate in this module', () => {
    navigate({ name: 'meal' });
    expect(hasNavigated()).toBe(true);
  });
});

describe('Link', () => {
  it('renders an href and navigates on plain click', () => {
    render(<Link to={{ name: 'meal' }} className="x" testId="lnk">Go</Link>);
    const a = screen.getByTestId('lnk');
    expect(a).toHaveAttribute('href', '#/meal');
    expect(a).toHaveClass('x');
    fireEvent.click(a);
    expect(window.location.hash).toBe('#/meal');
  });
  it('keeps the default behaviour for ctrl-click', () => {
    render(<Link to={{ name: 'meal' }} testId="lnk">Go</Link>);
    fireEvent.click(screen.getByTestId('lnk'), { ctrlKey: true });
    expect(window.location.hash).toBe('#/');
  });
});

describe('scroll memory', () => {
  it('returns a saved value once, then null', () => {
    saveScroll('results', 420);
    expect(takeScroll('results')).toBe(420);
    expect(takeScroll('results')).toBeNull();
  });
});

describe('WizardContext', () => {
  function Probe() {
    const s = useWizard();
    const dispatch = useWizardDispatch();
    return (
      <button data-testid="b" onClick={() => dispatch({ type: 'start' })}>
        {String(s.started)}:{s.adults}
      </button>
    );
  }
  it('provides state and dispatch, and honours `initial`', () => {
    render(<WizardProvider initial={{ adults: 3 }}><Probe /></WizardProvider>);
    expect(screen.getByTestId('b')).toHaveTextContent('false:3');
    fireEvent.click(screen.getByTestId('b'));
    expect(screen.getByTestId('b')).toHaveTextContent('true:3');
  });
  it('throws a clear error outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow(/WizardProvider/);
  });
});
