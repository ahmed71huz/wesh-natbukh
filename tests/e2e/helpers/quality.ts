/**
 * FILE: tests/e2e/helpers/quality.ts
 * PURPOSE: Shared helpers for the quality-gate specs (a11y, layout, shift, privacy, security): open a screen in a
 *          chosen language, walk the wizard through the UI, measure layout shift, collect console/network/CSP evidence.
 * USED BY: tests/e2e/a11y.spec.ts, layout.spec.ts, shift.spec.ts, privacy.spec.ts, security.spec.ts.
 *
 * BEGINNER NOTES
 * - This file is a small private copy of the few "open the app" calls the flow tests also use. It does not import
 *   the flow-test helpers, so the two sets of tests can change independently.
 * - A "seed" (?seed=lunch-basic) fills the wizard choices at startup. The language can only be changed on Welcome,
 *   so openScreen() loads the seed, picks the language on Welcome, then jumps to the wanted screen by changing the hash.
 */
import { expect, type Page, type Response } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export type Lang = 'ar' | 'en';
export type ScreenName = 'welcome' | 'meal' | 'people' | 'ingredients' | 'equipment' | 'allergies' | 'budget' | 'results' | 'recipe';
export const LANGS: readonly Lang[] = ['ar', 'en'];

/** The four fixed data scenarios from ARCHITECTURE 7.3. */
export const SEED_IDS = ['lunch-basic', 'light-meals', 'family-allergy', 'empty'] as const;
export type SeedId = (typeof SEED_IDS)[number];

/** A test id that only exists once the screen has its data (so we never measure a loading placeholder). */
const READY: Record<ScreenName, string> = {
  welcome: 'start-button',
  meal: 'meal-lunch',
  people: 'adults-plus',
  ingredients: 'ingredients-selected-count',
  equipment: 'equipment-pot',
  allergies: 'allergy-notice',
  budget: 'budget-slider',
  results: 'results-count',
  recipe: 'recipe-detail',
};

/** Waits until the named screen is on screen with its data and the fonts are loaded. */
export async function waitForScreen(page: Page, name: ScreenName): Promise<void> {
  await expect(page.getByTestId(`screen-${name}`)).toBeVisible();
  if (name === 'results') {
    // Results show either a list (with a count) or the empty state.
    await expect(page.getByTestId('results-count').or(page.getByTestId('results-empty'))).toBeVisible();
  } else if (name === 'recipe') {
    await expect(page.getByTestId('recipe-detail').or(page.getByTestId('recipe-not-found'))).toBeVisible();
  } else if (name === 'ingredients') {
    await expect(page.locator('button[data-testid^="ingredient-"]').first()).toBeVisible();
  } else if (name === 'allergies') {
    await expect(page.locator('button[data-testid^="allergy-"]').first()).toBeVisible();
  } else {
    await expect(page.getByTestId(READY[name])).toBeVisible();
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/**
 * Opens the app with a seed in the chosen language and shows the screen at `hash` ('#/results', '#/recipe/mujaddara').
 * Why the hash trick: the language buttons exist only on Welcome, so we stay on Welcome first, click the language,
 * then change the hash (the router listens to popstate, which a hash change fires).
 */
export async function openScreen(page: Page, opts: { seed: SeedId; lang: Lang; hash: string; screen: ScreenName }): Promise<void> {
  await page.goto(`/?seed=${opts.seed}#/`);
  await waitForScreen(page, 'welcome');
  await page.getByTestId('lang-menu').click();
  await page.getByTestId(`lang-${opts.lang}`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', opts.lang);
  await page.evaluate((h) => {
    window.location.hash = h;
  }, opts.hash);
  await waitForScreen(page, opts.screen);
}

/** Every wizard screen with the hash that shows it. */
export const WIZARD_SCREENS: ReadonlyArray<{ name: ScreenName; hash: string }> = [
  { name: 'welcome', hash: '#/' },
  { name: 'meal', hash: '#/meal' },
  { name: 'people', hash: '#/people' },
  { name: 'ingredients', hash: '#/ingredients' },
  { name: 'equipment', hash: '#/equipment' },
  { name: 'allergies', hash: '#/allergies' },
  { name: 'budget', hash: '#/budget' },
];

// ---------------------------------------------------------------------------------------------
// Walking the wizard through the UI (clicks only, no seed)
// ---------------------------------------------------------------------------------------------

export type ScreenVisitor = (name: ScreenName, step: number) => Promise<void>;

/**
 * Runs the whole wizard by clicking: Welcome, meal, people, ingredients, equipment, allergies, budget, results,
 * first recipe card. After each screen is ready, `visit` is called. Returns when the recipe detail is shown.
 */
export async function walkWizard(page: Page, lang: Lang, visit: ScreenVisitor): Promise<void> {
  let step = 0;
  await page.goto('/');
  await waitForScreen(page, 'welcome');
  await page.getByTestId('lang-menu').click();
  await page.getByTestId(`lang-${lang}`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await visit('welcome', step++);

  await page.getByTestId('start-button').click();
  await waitForScreen(page, 'meal');
  await visit('meal', step++);
  await page.getByTestId('meal-lunch').click();
  await page.getByTestId('meal-dinner').click();
  await page.getByTestId('next-button').click();

  await waitForScreen(page, 'people');
  await visit('people', step++);
  await page.getByTestId('adults-plus').click();
  await page.getByTestId('children-plus').click();
  await page.getByTestId('next-button').click();

  await waitForScreen(page, 'ingredients');
  await visit('ingredients', step++);
  const ingredientButtons = page.locator('button[data-testid^="ingredient-"]');
  for (let i = 0; i < 4; i++) await ingredientButtons.nth(i * 5).click();
  await page.getByTestId('next-button').click();

  await waitForScreen(page, 'equipment');
  await visit('equipment', step++);
  await page.getByTestId('equipment-pot').click();
  await page.getByTestId('equipment-pan').click();
  await page.getByTestId('next-button').click();

  await waitForScreen(page, 'allergies');
  await visit('allergies', step++);
  await page.getByTestId('allergy-gluten').click();
  await page.getByTestId('next-button').click();

  await waitForScreen(page, 'budget');
  await visit('budget', step++);
  await page.getByTestId('budget-plus').click();
  await page.getByTestId('next-button').click();

  await waitForScreen(page, 'results');
  await visit('results', step++);
  const firstCard = page.locator('[data-testid^="recipe-card-"]').first();
  await expect(firstCard).toBeVisible();
  await firstCard.click();
  await waitForScreen(page, 'recipe');
  await visit('recipe', step++);
}

// ---------------------------------------------------------------------------------------------
// Layout shift (L-55, L-62): raw entries, INCLUDING those with hadRecentInput
// ---------------------------------------------------------------------------------------------

export interface ShiftEntry {
  value: number;
  hadRecentInput: boolean;
  startTime: number;
  sources: string[];
}
export interface ShiftReading {
  sum: number;
  entries: ShiftEntry[];
}

/**
 * Installs a PerformanceObserver (buffered: true) before any page script runs. It adds up EVERY layout-shift
 * entry, including the ones the browser marks hadRecentInput (those are normally ignored by CLS, but a click that
 * moves the layout is exactly the bug we want to see). Call once per page, before page.goto().
 */
export async function installShiftObserver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __ls: { sum: number; entries: unknown[] }; __lsObs?: PerformanceObserver };
    w.__ls = { sum: 0, entries: [] };
    const take = (list: PerformanceEntryList): void => {
      for (const raw of list) {
        const e = raw as unknown as {
          value: number;
          hadRecentInput: boolean;
          startTime: number;
          sources?: Array<{ node: Node | null }>;
        };
        w.__ls.sum += e.value;
        w.__ls.entries.push({
          value: e.value,
          hadRecentInput: e.hadRecentInput,
          startTime: e.startTime,
          sources: (e.sources ?? []).map((s) => {
            const n = s.node;
            if (!(n instanceof Element)) return String(n);
            return `${n.tagName.toLowerCase()}${n.getAttribute('data-testid') ? `[${n.getAttribute('data-testid')}]` : ''}.${String(n.className)}`;
          }),
        });
      }
    };
    try {
      const obs = new PerformanceObserver((l) => take(l.getEntries()));
      obs.observe({ type: 'layout-shift', buffered: true });
      w.__lsObs = obs;
    } catch {
      // layout-shift unsupported: the sum stays 0 and the self-check test below catches it.
    }
  });
}

/** Forgets everything measured so far (call right before the action you want to measure). */
export async function resetShift(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __ls: { sum: number; entries: unknown[] }; __lsObs?: PerformanceObserver };
    w.__lsObs?.takeRecords();
    w.__ls = { sum: 0, entries: [] };
  });
}

/** Reads the sum of every layout-shift entry since the last reset, after letting two frames and a short wait pass. */
export async function readShift(page: Page): Promise<ShiftReading> {
  await page.waitForTimeout(350);
  return page.evaluate(
    () =>
      new Promise<ShiftReading>((resolve) => {
        const w = window as unknown as { __ls: ShiftReading; __lsObs?: PerformanceObserver };
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const pending = w.__lsObs?.takeRecords() ?? [];
            let extra = 0;
            const extraEntries: ShiftEntry[] = [];
            for (const raw of pending) {
              const e = raw as unknown as { value: number; hadRecentInput: boolean; startTime: number };
              extra += e.value;
              extraEntries.push({ value: e.value, hadRecentInput: e.hadRecentInput, startTime: e.startTime, sources: ['(late entry)'] });
            }
            resolve({ sum: w.__ls.sum + extra, entries: [...w.__ls.entries, ...extraEntries] });
          }),
        );
      }),
  );
}

/** Resets, runs the action, and returns what shifted. */
export async function measureShift(page: Page, action: () => Promise<void>): Promise<ShiftReading> {
  await resetShift(page);
  await action();
  return readShift(page);
}

/** The gate: raw sum must be at most 0.001 (ARCHITECTURE section 9: 0 raw layout shift). */
export const SHIFT_LIMIT = 0.001;

export function shiftMessage(label: string, r: ShiftReading): string {
  return `${label}: layout shift sum ${r.sum.toFixed(5)} entries ${JSON.stringify(r.entries)}`;
}

// ---------------------------------------------------------------------------------------------
// Console, CSP violations, network
// ---------------------------------------------------------------------------------------------

export interface Monitors {
  consoleProblems: string[];
  pageErrors: string[];
  requests: string[];
  responses: Array<{ url: string; status: number; headers: Record<string, string> }>;
  cspViolations: () => Promise<string[]>;
}

/** Starts recording console errors/warnings, uncaught errors, every request and response, and CSP violations. */
export async function attachMonitors(page: Page): Promise<Monitors> {
  const m: Monitors = {
    consoleProblems: [],
    pageErrors: [],
    requests: [],
    responses: [],
    cspViolations: async () => [],
  };
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      w.__csp.push(`${e.violatedDirective} blocked ${e.blockedURI}`);
    });
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') m.consoleProblems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => m.pageErrors.push(err.message));
  page.on('request', (req) => m.requests.push(req.url()));
  page.on('response', (res: Response) => {
    m.responses.push({ url: res.url(), status: res.status(), headers: res.headers() });
  });
  m.cspViolations = () => page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Expected security headers (read from the same file the server uses)
// ---------------------------------------------------------------------------------------------

export function expectedHeaders(): Record<string, string> {
  const raw = readFileSync(path.join(process.cwd(), 'headers.config.json'), 'utf8');
  const parsed = JSON.parse(raw) as { headers: Record<string, string> };
  return parsed.headers;
}

/** Returns a list of problems (empty = all 7 headers present and exactly equal). `headers` keys are lower-case. */
export function headerProblems(label: string, headers: Record<string, string>): string[] {
  const problems: string[] = [];
  const expected = expectedHeaders();
  for (const [name, value] of Object.entries(expected)) {
    const actual = headers[name.toLowerCase()];
    if (actual === undefined) problems.push(`${label}: missing ${name}`);
    else if (actual !== value) problems.push(`${label}: ${name} is "${actual}" but should be "${value}"`);
  }
  if ((headers['permissions-policy'] ?? '').includes('interest-cohort')) problems.push(`${label}: Permissions-Policy contains interest-cohort`);
  return problems;
}

// ---------------------------------------------------------------------------------------------
// In-page measurements
// ---------------------------------------------------------------------------------------------

export interface LayoutReport {
  scrollWidth: number;
  smallTargets: string[];
  buttonCount: number;
}

/** Page width and every visible button / link / slider smaller than 44x44 CSS px. */
export async function measureLayout(page: Page): Promise<LayoutReport> {
  return page.evaluate(() => {
    const small: string[] = [];
    const els = Array.from(document.querySelectorAll('button, a, input[type="range"]'));
    let counted = 0;
    for (const el of els) {
      const style = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || r.width === 0 || r.height === 0) continue;
      counted++;
      if (r.width < 44 || r.height < 44) {
        const id = el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? el.tagName.toLowerCase();
        small.push(`${el.tagName.toLowerCase()}[${id}] ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
      }
    }
    return { scrollWidth: document.documentElement.scrollWidth, smallTargets: small, buttonCount: counted };
  });
}

/** Rewrites a hash like '#/recipe/mujaddara' to the recipe id (used in test titles). */
export function lastSegment(hash: string): string {
  return hash.split('/').pop() ?? hash;
}
