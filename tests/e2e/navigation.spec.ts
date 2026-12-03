/**
 * FILE: tests/e2e/navigation.spec.ts
 * PURPOSE: Back and forward behaviour AC-11.x and AC-G6 at 375x667: values kept on every step, in-app back and the
 *          browser back/forward, detail back keeps the list and scroll position, reload falls back to Welcome.
 * USED BY: `npm run test:e2e` (project mobile-375).
 */
import { expect, test, type Page } from '@playwright/test';
import { expectedRecipeIds } from './helpers/expected';
import {
  gotoApp,
  gotoSeedResults,
  next,
  resultIds,
  selectMeals,
  setBudget,
  setPeople,
  startWizard,
  tid,
  toggleAllergen,
  toggleEquipment,
  toggleIngredient,
} from './helpers/app';

const CHOICES = {
  meals: ['breakfast', 'dinner'],
  adults: 3,
  children: 1,
  onHand: ['rice', 'egg'],
  equipment: ['oven', 'pan'],
  excluded: ['gluten'],
  budget: 250,
  lang: 'en' as const,
};

/** Assert that the screen currently shown still holds the values chosen in CHOICES. */
async function expectValues(page: Page, screen: string): Promise<void> {
  if (screen === 'meal') {
    for (const m of ['breakfast', 'lunch', 'dinner', 'snack']) {
      await expect(tid(page, `meal-${m}`)).toHaveAttribute('aria-pressed', String(CHOICES.meals.includes(m)));
    }
  } else if (screen === 'people') {
    await expect(tid(page, 'adults-value')).toHaveText('3');
    await expect(tid(page, 'children-value')).toHaveText('1');
  } else if (screen === 'ingredients') {
    for (const id of CHOICES.onHand) await expect(tid(page, `ingredient-${id}`)).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'ingredients-selected-count')).toContainText('2');
  } else if (screen === 'equipment') {
    for (const id of ['airFryer', 'oven', 'microwave', 'pot', 'pan']) {
      await expect(tid(page, `equipment-${id}`)).toHaveAttribute('aria-pressed', String(CHOICES.equipment.includes(id)));
    }
  } else if (screen === 'allergies') {
    await expect(tid(page, 'allergy-gluten')).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'allergy-dairy')).toHaveAttribute('aria-pressed', 'false');
  } else if (screen === 'budget') {
    await expect(tid(page, 'budget-slider')).toHaveAttribute('aria-valuenow', '250');
  }
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
}

const ORDER = ['meal', 'people', 'ingredients', 'equipment', 'allergies', 'budget'] as const;

async function fillEverything(page: Page): Promise<void> {
  await startWizard(page, CHOICES.lang);
  await selectMeals(page, CHOICES.meals);
  await next(page);
  await setPeople(page, CHOICES.adults, CHOICES.children);
  await next(page);
  await expect(tid(page, 'ingredient-rice')).toBeVisible();
  for (const id of CHOICES.onHand) await toggleIngredient(page, id);
  await next(page);
  for (const id of CHOICES.equipment) await toggleEquipment(page, id);
  await next(page);
  for (const id of CHOICES.excluded) await toggleAllergen(page, id);
  await next(page);
  await setBudget(page, CHOICES.budget);
}

test.describe('back and forward keep every value (AC-11.2, AC-G6)', () => {
  test('in-app back through all screens, then forward again', async ({ page }) => {
    await fillEverything(page);
    // Back from budget to meal, checking each screen.
    for (let i = ORDER.length - 1; i >= 0; i -= 1) {
      const screen = ORDER[i] as string;
      await expect(tid(page, `screen-${screen}`)).toBeVisible();
      await expect(tid(page, 'step-indicator')).toHaveText(`Step ${i + 1} of 6`);
      await expectValues(page, screen);
      await tid(page, 'back-button').click();
    }
    await expect(tid(page, 'screen-welcome')).toBeVisible();
    await expect(tid(page, 'back-button')).toHaveCount(0);
    await tid(page, 'start-button').click();
    // Forward again with Next.
    for (let i = 0; i < ORDER.length; i += 1) {
      const screen = ORDER[i] as string;
      await expect(tid(page, `screen-${screen}`)).toBeVisible();
      await expectValues(page, screen);
      if (i < ORDER.length - 1) await next(page);
    }
    await next(page);
    await expect(tid(page, 'results-list')).toBeVisible();
    expect(await resultIds(page)).toEqual(
      expectedRecipeIds({
        meals: CHOICES.meals, adults: 3, children: 1, onHand: CHOICES.onHand, equipment: CHOICES.equipment,
        excluded: CHOICES.excluded, budget: 250, lang: 'en',
      }),
    );
  });

  test('browser back and forward behave like the in-app buttons (AC-11.3)', async ({ page }) => {
    await fillEverything(page);
    const origin = new URL(page.url()).origin;
    for (let i = ORDER.length - 2; i >= 0; i -= 1) {
      await page.goBack();
      const screen = ORDER[i] as string;
      await expect(tid(page, `screen-${screen}`)).toBeVisible();
      await expectValues(page, screen);
      expect(new URL(page.url()).origin).toBe(origin);
    }
    for (let i = 1; i < ORDER.length; i += 1) {
      await page.goForward();
      const screen = ORDER[i] as string;
      await expect(tid(page, `screen-${screen}`)).toBeVisible();
      await expectValues(page, screen);
    }
  });

  test('a deep-linked first page: in-app back never leaves the site (AC-11.3)', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/results' });
    await expect(tid(page, 'results-list')).toBeVisible();
    const origin = new URL(page.url()).origin;
    await tid(page, 'back-button').click();
    await expect(tid(page, 'screen-budget')).toBeVisible();
    expect(new URL(page.url()).origin).toBe(origin);
    await tid(page, 'back-button').click();
    await expect(tid(page, 'screen-allergies')).toBeVisible();
  });

  test('every screen except Welcome has a back button of at least 44x44 (AC-11.1)', async ({ page }) => {
    await gotoApp(page);
    await expect(tid(page, 'back-button')).toHaveCount(0);
    await fillEverything(page);
    for (let i = ORDER.length - 1; i >= 0; i -= 1) {
      const box = await tid(page, 'back-button').boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      await expect(tid(page, 'back-button')).toHaveAccessibleName('Back');
      await tid(page, 'back-button').click();
    }
  });
});

test.describe('detail and results (AC-11.1, AC-11.4)', () => {
  test('detail back returns to the list with the same cards and scroll position', async ({ page }) => {
    await gotoSeedResults(page, 'family-allergy');
    const before = await resultIds(page);
    expect(before.length).toBe(20);
    const target = tid(page, `recipe-card-${before[9]}`);
    await target.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 40));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    const y = await page.evaluate(() => window.scrollY);
    await target.click();
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await tid(page, 'back-button').click();
    await expect(tid(page, 'results-list')).toBeVisible();
    expect(await resultIds(page)).toEqual(before);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(y - 2);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(y + 2);
  });

  test('browser back from the detail also keeps the position', async ({ page }) => {
    await gotoSeedResults(page, 'family-allergy');
    const ids = await resultIds(page);
    await tid(page, `recipe-card-${ids[12]}`).scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    const y = await page.evaluate(() => window.scrollY);
    await tid(page, `recipe-card-${ids[12]}`).click();
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    await page.goBack();
    await expect(tid(page, 'results-list')).toBeVisible();
    await expect.poll(() => page.evaluate((top) => Math.abs(window.scrollY - top), y)).toBeLessThanOrEqual(2);
  });

  test('card links open the detail of that recipe', async ({ page }) => {
    await gotoSeedResults(page, 'light-meals');
    await tid(page, 'recipe-card-hummus').click();
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    await expect(page).toHaveURL(/#\/recipe\/hummus$/);
  });
});

test.describe('reload and bad routes (AC-11.5)', () => {
  test('reload mid-wizard shows Welcome, not a blank page', async ({ page }) => {
    await startWizard(page, 'en');
    await tid(page, 'meal-lunch').click();
    await next(page);
    await next(page);
    await expect(tid(page, 'screen-ingredients')).toBeVisible();
    await page.reload();
    await expect(tid(page, 'screen-welcome')).toBeVisible();
    await expect(tid(page, 'screen-heading')).toHaveText(/\S/);
    await expect(tid(page, 'start-button')).toBeVisible();
    // Arabic default again: language is not stored.
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  });

  test('opening a later screen directly falls back to Welcome', async ({ page }) => {
    for (const hash of ['/results', '/budget', '/recipe/mujaddara', '/nonsense', '/recipe/%3Cb%3E']) {
      await gotoApp(page, { hash });
      await expect(tid(page, 'screen-welcome')).toBeVisible();
    }
  });
});
