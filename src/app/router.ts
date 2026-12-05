/**
 * FILE: src/app/router.ts
 * PURPOSE: A tiny router with no library. It reads/writes the URL hash (#/meal, #/recipe/abc) and keeps the browser back button working.
 * USED BY: AppShell (shows the screen for the current route), screens (Link, navigate, goBack), ScreenLayout (hasNavigated).
 *
 * BEGINNER NOTES - how a history router works
 * - The browser keeps a list of visited pages ("history"). history.pushState adds an entry WITHOUT reloading the page;
 *   the back button then fires a "popstate" event.
 * - We use the part after "#" (the hash) as the route, so a plain static server never needs special rules.
 * - Each entry we create stores { idx }: how many in-app steps deep we are. idx 0 = the first page of this visit.
 *   goBack uses it so the in-app Back button never leaves our site (at idx 0 it goes to the parent screen instead).
 * - React reads the current route with useSyncExternalStore: "subscribe to something outside React; re-render when it says it changed".
 * - This file is .ts (no JSX), so Link is written with createElement instead of <a ...>.
 */
import { createElement, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';

export type Route =
  | { name: 'welcome' }
  | { name: 'meal' }
  | { name: 'people' }
  | { name: 'ingredients' }
  | { name: 'equipment' }
  | { name: 'allergies' }
  | { name: 'budget' }
  | { name: 'results' }
  | { name: 'recipe'; id: string }
  | { name: 'dishes' } // the list of all meals (skips the wizard questions)
  | { name: 'dish'; id: string }; // one meal opened from that list

// Routes that have no extra parameter, in wizard order. Used for parsing.
type SimpleName = Exclude<Route['name'], 'recipe' | 'dish'>;
const SIMPLE_ROUTES: readonly SimpleName[] = [
  'welcome', 'meal', 'people', 'ingredients', 'equipment', 'allergies', 'budget', 'results', 'dishes',
];
// Only safe recipe ids are accepted: lowercase letters, digits, dashes, up to 60 characters.
const RECIPE_ID = /^[a-z0-9-]{1,60}$/;
const WELCOME: Route = { name: 'welcome' };

/** Turns a hash like '#/meal' into a Route. Anything unknown or invalid becomes welcome. */
export function parseRoute(hash: string): Route {
  const path = hash.startsWith('#') ? hash.slice(1) : hash;
  if (path === '' || path === '/') return { name: 'welcome' };
  const match = /^\/([^/]+)(?:\/(.*))?$/.exec(path);
  if (!match) return { name: 'welcome' };
  const first = match[1];
  const rest = match[2];
  if (first === 'recipe' || first === 'dish') {
    return rest !== undefined && RECIPE_ID.test(rest) ? { name: first, id: rest } : { name: 'welcome' };
  }
  const found = SIMPLE_ROUTES.find((n) => n === first);
  // Simple routes take no extra path part ('#/meal/x' is unknown).
  return found !== undefined && rest === undefined ? ({ name: found } as Route) : { name: 'welcome' };
}

/** The opposite of parseRoute: { name: 'meal' } -> '#/meal'. */
export function routeToHash(route: Route): string {
  if (route.name === 'welcome') return '#/';
  if (route.name === 'recipe' || route.name === 'dish') return `#/${route.name}/${route.id}`;
  return `#/${route.name}`;
}

/** The screen the in-app Back button goes to. welcome has none. */
export function parentRoute(route: Route): Route | null {
  switch (route.name) {
    case 'welcome': return null;
    case 'meal': return { name: 'welcome' };
    case 'people': return { name: 'meal' };
    case 'ingredients': return { name: 'people' };
    case 'equipment': return { name: 'ingredients' };
    case 'allergies': return { name: 'equipment' };
    case 'budget': return { name: 'allergies' };
    case 'results': return { name: 'budget' };
    case 'recipe': return { name: 'results' };
    case 'dishes': return { name: 'welcome' };
    case 'dish': return { name: 'dishes' };
  }
}

// ---- Module state -------------------------------------------------------------------------

const listeners = new Set<() => void>();
let navigated = false; // flips to true on the first navigate() or popstate

// useSyncExternalStore needs getSnapshot to return the SAME object while nothing changed,
// so we cache the parsed Route and only re-parse when the hash text changes.
let cachedHash: string | null = null;
let cachedRoute: Route = WELCOME;

function notify(): void {
  listeners.forEach((l) => l());
}

/** Reads how deep we are from history.state ({ idx }). Missing or invalid means 0. */
function currentIdx(): number {
  const state: unknown = window.history.state;
  if (typeof state === 'object' && state !== null && 'idx' in state) {
    const idx = (state as { idx: unknown }).idx;
    if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0) return idx;
  }
  return 0;
}

function getSnapshot(): Route {
  const hash = window.location.hash;
  if (hash !== cachedHash) {
    cachedHash = hash;
    cachedRoute = parseRoute(hash);
  }
  return cachedRoute;
}

function getServerSnapshot(): Route {
  return WELCOME;
}

function onPopState(): void {
  navigated = true;
  notify();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('popstate', onPopState);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('popstate', onPopState);
  };
}

// ---- Public API ---------------------------------------------------------------------------

/** Goes to a route. push (default) adds a history entry; replace swaps the current one. */
export function navigate(route: Route, opts?: { replace?: boolean }): void {
  const hash = routeToHash(route);
  navigated = true;
  if (opts?.replace) {
    window.history.replaceState({ idx: currentIdx() }, '', hash);
  } else {
    window.history.pushState({ idx: currentIdx() + 1 }, '', hash);
  }
  notify();
}

/** In-app Back. Uses real history when we are deeper than idx 0; otherwise goes to the parent screen. Never leaves the site. */
export function goBack(): void {
  if (currentIdx() > 0) {
    window.history.back();
    return;
  }
  const parent = parentRoute(getSnapshot());
  if (parent !== null) navigate(parent, { replace: true });
}

/** React hook: the current Route. Re-renders the component when it changes. */
export function useRoute(): Route {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** false until the first navigate() or back/forward press (used to skip focusing the heading on first load). */
export function hasNavigated(): boolean {
  return navigated;
}

/** A link that changes route without reloading. Ctrl/middle/shift-click keep the browser's default (open in new tab). */
export function Link(props: { to: Route; className?: string; children: ReactNode; testId?: string }) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>): void => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(props.to);
  };
  return createElement(
    'a',
    { href: routeToHash(props.to), className: props.className, onClick, 'data-testid': props.testId },
    props.children,
  );
}

// ---- Scroll memory (used by AppShell) -------------------------------------------------------

const savedScroll = new Map<string, number>();

/** Remembers the scroll position under a key (e.g. 'results'). */
export function saveScroll(key: string, y: number): void {
  savedScroll.set(key, y);
}

/** Returns the saved position once and forgets it; null if none. */
export function takeScroll(key: string): number | null {
  const y = savedScroll.get(key);
  if (y === undefined) return null;
  savedScroll.delete(key);
  return y;
}
