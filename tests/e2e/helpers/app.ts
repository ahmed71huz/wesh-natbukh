/**
 * FILE: tests/e2e/helpers/app.ts
 * PURPOSE: Small helpers shared by the e2e specs: open the app (optionally with a seed or a hash route), drive the
 *          wizard through the UI, and read results. Only test ids from ARCHITECTURE section 7 are used.
 * USED BY: flow, language, navigation, filters and desktop specs.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page } from '@playwright/test';
import type { Choices } from './expected';

export type Lang = 'ar' | 'en';

// Arabic and Arabic-supplement script ranges: "is there any Arabic text left on screen?".
const ARABIC_RANGES: readonly (readonly [number, number])[] = [
  [0x0600, 0x06ff],
  [0x0750, 0x077f],
  [0x08a0, 0x08ff],
  [0xfb50, 0xfdff],
  [0xfe70, 0xfefe],
];
export const ARABIC_SCRIPT = new RegExp(`[${ARABIC_RANGES.map(([a, b]) => `${String.fromCharCode(a)}-${String.fromCharCode(b)}`).join('')}]`);

export const tid = (page: Page, id: string): Locator => page.getByTestId(id);

/** Open the app. `seed` becomes ?seed=<id>; `hash` is the route without '#', for example '/results'. */
export async function gotoApp(page: Page, opts: { seed?: string; hash?: string } = {}): Promise<void> {
  const query = opts.seed ? `?seed=${encodeURIComponent(opts.seed)}` : '';
  const hash = opts.hash !== undefined ? `#${opts.hash}` : '';
  await page.goto(`/${query}${hash}`);
  await expect(tid(page, 'screen-heading')).toBeVisible();
}

/** Open a seeded scenario straight on the results screen and wait until the list (or the empty state) is drawn. */
export async function gotoSeedResults(page: Page, seed: string): Promise<void> {
  await gotoApp(page, { seed, hash: '/results' });
  await waitForResults(page);
}

export async function waitForResults(page: Page): Promise<void> {
  await expect(tid(page, 'screen-results')).toBeVisible();
  await expect(tid(page, 'results-list').or(tid(page, 'results-empty'))).toBeVisible();
}

/** Welcome: pick the language, press Start, land on the meal screen. */
export async function startWizard(page: Page, lang: Lang): Promise<void> {
  await gotoApp(page);
  await tid(page, 'lang-menu').click();
  await tid(page, `lang-${lang}`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await tid(page, 'start-button').click();
  await expect(tid(page, 'screen-meal')).toBeVisible();
}

export async function next(page: Page): Promise<void> {
  await tid(page, 'next-button').click();
}

export async function selectMeals(page: Page, meals: readonly string[]): Promise<void> {
  for (const m of meals) await tid(page, `meal-${m}`).click();
}

/** People screen: press the +/- buttons until the shown numbers match. Starts from whatever is shown. */
export async function setPeople(page: Page, adults: number, children: number): Promise<void> {
  // Reduce first so the total limit (6) never blocks an increase.
  await stepTo(page, 'children', children, true);
  await stepTo(page, 'adults', adults, true);
  await stepTo(page, 'adults', adults, false);
  await stepTo(page, 'children', children, false);
  await expect(tid(page, 'adults-value')).toHaveText(String(adults));
  await expect(tid(page, 'children-value')).toHaveText(String(children));
}

async function stepTo(page: Page, who: 'adults' | 'children', target: number, onlyDown: boolean): Promise<void> {
  for (let guard = 0; guard < 10; guard += 1) {
    const current = Number(await tid(page, `${who}-value`).innerText());
    if (current === target) return;
    if (current > target) await tid(page, `${who}-minus`).click();
    else if (!onlyDown) await tid(page, `${who}-plus`).click();
    else return;
  }
}

export async function toggleIngredient(page: Page, id: string): Promise<void> {
  await tid(page, `ingredient-${id}`).click();
}
export async function toggleEquipment(page: Page, id: string): Promise<void> {
  await tid(page, `equipment-${id}`).click();
}
export async function toggleAllergen(page: Page, id: string): Promise<void> {
  await tid(page, `allergy-${id}`).click();
}

/** Budget screen: type a value into the slider (it snaps to the 5 SAR grid in the app). */
export async function setBudget(page: Page, value: number): Promise<void> {
  await tid(page, 'budget-slider').fill(String(value));
  await expect(tid(page, 'budget-slider')).toHaveValue(String(value));
}

/** Recipe ids of the visible result cards, in page order. */
export async function resultIds(page: Page): Promise<string[]> {
  const ids = await page.locator('[data-testid^="recipe-card-"]').evaluateAll((els) =>
    els.map((el) => (el.getAttribute('data-testid') ?? '').replace('recipe-card-', '')),
  );
  return ids;
}

/** Drive the whole wizard from Welcome to Results with the given choices. */
export async function runWizard(page: Page, c: Choices): Promise<void> {
  await startWizard(page, c.lang ?? 'ar');
  await selectMeals(page, c.meals);
  await next(page);
  await expect(tid(page, 'screen-people')).toBeVisible();
  await setPeople(page, c.adults, c.children);
  await next(page);
  await expect(tid(page, 'screen-ingredients')).toBeVisible();
  await expect(tid(page, `ingredient-${c.onHand[0] ?? 'rice'}`)).toBeVisible();
  for (const id of c.onHand) await toggleIngredient(page, id);
  await next(page);
  await expect(tid(page, 'screen-equipment')).toBeVisible();
  for (const id of c.equipment) await toggleEquipment(page, id);
  await next(page);
  await expect(tid(page, 'screen-allergies')).toBeVisible();
  for (const id of c.excluded) await toggleAllergen(page, id);
  await next(page);
  await expect(tid(page, 'screen-budget')).toBeVisible();
  await setBudget(page, c.budget);
  await next(page);
  await waitForResults(page);
}

/** Visible text of the page without the two language buttons (their labels stay Arabic/English by design). */
export async function textWithoutLangButtons(page: Page): Promise<string> {
  return page.evaluate(() => {
    const clone = document.body.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[data-testid="lang-ar"], [data-testid="lang-en"]').forEach((n) => n.remove());
    return `${clone.innerText ?? clone.textContent ?? ''}\n${document.title}`;
  });
}

/** Horizontal centre of an element in CSS pixels. */
export async function centreX(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('element has no box');
  return box.x + box.width / 2;
}

export interface Scenario { choices: Choices; expected: string[] }
export interface ScenarioFile { seeds: Record<string, Scenario>; ui: Record<string, Scenario> }

/** Reads the pinned lists (fixtures/scenarios.json). Read with fs because Node needs an import attribute for JSON modules. */
export function loadScenarios(): ScenarioFile {
  const file = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/scenarios.json');
  return JSON.parse(readFileSync(file, 'utf8')) as ScenarioFile;
}

/** Open a seed, switch the language on Welcome, then click through the six Next buttons to Results. */
export async function gotoSeedResultsIn(page: Page, seed: string, lang: Lang): Promise<void> {
  await gotoApp(page, { seed, hash: '/' });
  await tid(page, 'lang-menu').click();
  await tid(page, `lang-${lang}`).click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await tid(page, 'start-button').click();
  for (let i = 0; i < 6; i += 1) await next(page);
  await waitForResults(page);
}
