/**
 * FILE: tests/e2e/flow.spec.ts
 * PURPOSE: Core wizard flow at 375x667: a full valid run in both languages (AC-G3), the per-step rules
 *          (AC-2.x to AC-5.x, AC-7.x) and the pinned scenario lists (AC-8.6).
 * USED BY: `npm run test:e2e` (project mobile-375).
 */
import { expect, test } from '@playwright/test';
import { expectedRecipeIds, ingredients } from './helpers/expected';
import {
  gotoApp,
  gotoSeedResults,
  loadScenarios,
  next,
  resultIds,
  runWizard,
  selectMeals,
  setPeople,
  startWizard,
  tid,
  toggleEquipment,
} from './helpers/app';

const scenarios = loadScenarios();
const seedScenarios = scenarios.seeds;
const uiScenarios = scenarios.ui;

test.describe('pinned lists agree with the independent implementation', () => {
  for (const [name, s] of [...Object.entries(seedScenarios), ...Object.entries(uiScenarios)]) {
    test(`${name}: pinned literal equals expected.ts`, () => {
      expect(s.expected).toEqual(expectedRecipeIds(s.choices));
    });
  }
  test('data facts: seed list sizes', () => {
    expect(seedScenarios['lunch-basic']?.expected).toHaveLength(16);
    expect(seedScenarios['light-meals']?.expected).toEqual(['dates-peanut-milk', 'dates-peanut-butter', 'hummus', 'cucumber-yogurt-salad']);
    expect(seedScenarios['family-allergy']?.expected).toHaveLength(20);
    expect(seedScenarios['empty']?.expected).toHaveLength(0);
  });
});

test.describe('seeds show exactly the pinned recipes, in order (AC-8.6)', () => {
  for (const [seed, s] of Object.entries(seedScenarios)) {
    test(`seed ${seed}`, async ({ page }) => {
      await gotoSeedResults(page, seed);
      if (s.expected.length === 0) {
        await expect(tid(page, 'results-empty')).toBeVisible();
        expect(await resultIds(page)).toEqual([]);
      } else {
        expect(await resultIds(page)).toEqual(s.expected);
        await expect(tid(page, 'results-count')).toContainText(String(s.expected.length));
      }
    });
  }

  test('the seed is removed from the address bar and a reload falls back to Welcome', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/results' });
    await expect(page).toHaveURL(/\/#\/results$/);
    expect(page.url()).not.toContain('seed');
    await page.reload();
    await expect(tid(page, 'screen-welcome')).toBeVisible();
  });

  test('an unknown seed is ignored and Welcome is shown', async ({ page }) => {
    await gotoApp(page, { seed: 'no-such-seed', hash: '/results' });
    await expect(tid(page, 'screen-welcome')).toBeVisible();
  });
});

test.describe('UI-driven scenarios match the pinned lists (AC-8.6)', () => {
  for (const [name, s] of Object.entries(uiScenarios)) {
    test(`${name} (${s.choices.lang})`, async ({ page }) => {
      await runWizard(page, s.choices);
      if (s.expected.length === 0) {
        await expect(tid(page, 'results-empty')).toBeVisible();
      }
      expect(await resultIds(page)).toEqual(s.expected);
    });
  }
});

test.describe('a full valid run reaches Results (AC-G3)', () => {
  for (const lang of ['ar', 'en'] as const) {
    test(`full run in ${lang}`, async ({ page }) => {
      await startWizard(page, lang);
      await selectMeals(page, ['lunch']);
      await next(page);
      await next(page); // people: defaults
      await next(page); // ingredients: none
      await toggleEquipment(page, 'pot');
      await next(page); // equipment
      await next(page); // allergies: none
      await next(page); // budget: default 100
      await expect(tid(page, 'screen-results')).toBeVisible();
      await expect(tid(page, 'results-list')).toBeVisible();
      const expected = expectedRecipeIds({
        meals: ['lunch'], adults: 2, children: 0, onHand: [], equipment: ['pot'], excluded: [], budget: 100, lang,
      });
      expect(await resultIds(page)).toEqual(expected);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
    });
  }
});

test.describe('meal screen (AC-2.x)', () => {
  test('four labelled buttons, toggles, Next disabled until one is chosen', async ({ page }) => {
    await startWizard(page, 'en');
    for (const m of ['breakfast', 'lunch', 'dinner', 'snack']) {
      await expect(tid(page, `meal-${m}`)).toBeVisible();
      await expect(tid(page, `meal-${m}`)).toHaveText(/\S/);
      await expect(tid(page, `meal-${m}`)).toHaveAttribute('aria-pressed', 'false');
    }
    await expect(tid(page, 'next-button')).toBeDisabled();
    await expect(tid(page, 'next-hint')).toHaveText(/at least one meal/i);
    await tid(page, 'meal-dinner').click();
    await expect(tid(page, 'meal-dinner')).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'next-button')).toBeEnabled();
    await expect(tid(page, 'next-hint')).toHaveText('');
    await tid(page, 'meal-snack').click();
    await expect(tid(page, 'meal-snack')).toHaveAttribute('aria-pressed', 'true');
    await tid(page, 'meal-dinner').click();
    await tid(page, 'meal-snack').click();
    await expect(tid(page, 'next-button')).toBeDisabled();
  });

  test('Next is blocked with a message in Arabic too', async ({ page }) => {
    await startWizard(page, 'ar');
    await expect(tid(page, 'next-button')).toBeDisabled();
    await expect(tid(page, 'next-hint')).toHaveText(/\S/);
  });
});

test.describe('people screen (AC-3.x)', () => {
  test('defaults 2 adults 0 children, total, announced values', async ({ page }) => {
    await startWizard(page, 'en');
    await selectMeals(page, ['lunch']);
    await next(page);
    await expect(tid(page, 'adults-value')).toHaveText('2');
    await expect(tid(page, 'children-value')).toHaveText('0');
    await expect(tid(page, 'people-total')).toContainText('2');
    await expect(tid(page, 'adults-value')).toHaveAttribute('aria-live', 'polite');
    await expect(tid(page, 'people-limit-hint')).toHaveAttribute('aria-live', 'polite');
    await expect(tid(page, 'children-minus')).toBeDisabled();
    await expect(tid(page, 'adults-minus')).toBeEnabled();
  });

  test('limits: adults min 1, total max 6 disables both plus buttons', async ({ page }) => {
    await startWizard(page, 'en');
    await selectMeals(page, ['lunch']);
    await next(page);
    await tid(page, 'adults-minus').click();
    await expect(tid(page, 'adults-value')).toHaveText('1');
    await expect(tid(page, 'adults-minus')).toBeDisabled();
    await expect(tid(page, 'adults-minus')).toHaveAttribute('aria-disabled', 'true');
    await expect(tid(page, 'people-limit-hint')).toHaveText(/at least 1 adult/i);
    for (let i = 0; i < 5; i += 1) await tid(page, 'children-plus').click();
    await expect(tid(page, 'children-value')).toHaveText('5');
    await expect(tid(page, 'people-total')).toContainText('6');
    await expect(tid(page, 'adults-plus')).toBeDisabled();
    await expect(tid(page, 'children-plus')).toBeDisabled();
    await expect(tid(page, 'adults-plus')).toHaveAttribute('aria-disabled', 'true');
    await expect(tid(page, 'people-limit-hint')).toHaveText(/maximum 6/i);
    await tid(page, 'children-minus').click();
    await expect(tid(page, 'adults-plus')).toBeEnabled();
  });

  test('setPeople helper reaches 3 adults and 3 children', async ({ page }) => {
    await startWizard(page, 'en');
    await selectMeals(page, ['lunch']);
    await next(page);
    await setPeople(page, 3, 3);
    await expect(tid(page, 'people-total')).toContainText('6');
  });
});

test.describe('ingredients screen (AC-4.x)', () => {
  test('every non-staple ingredient has a button, staples are hidden, count follows selection', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/ingredients' });
    await expect(tid(page, 'screen-ingredients')).toBeVisible();
    await expect(tid(page, 'ingredients-selected-count')).toBeVisible();
    for (const ing of ingredients) {
      const staple = ['salt', 'pepper', 'oil', 'water'].includes(ing.id);
      await expect(tid(page, `ingredient-${ing.id}`)).toHaveCount(staple ? 0 : 1);
    }
    await expect(page.locator('[data-testid^="ingredient-group-"]').first()).toBeVisible();
    await expect(tid(page, 'ingredients-selected-count')).toContainText('0');
    await tid(page, 'ingredient-rice').click();
    await tid(page, 'ingredient-egg').click();
    await expect(tid(page, 'ingredient-rice')).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'ingredients-selected-count')).toContainText('2');
    await tid(page, 'ingredient-rice').click();
    await expect(tid(page, 'ingredients-selected-count')).toContainText('1');
    await tid(page, 'ingredient-egg').click();
    // Zero selections are allowed: Next stays enabled.
    await expect(tid(page, 'next-button')).toBeEnabled();
  });

  test('an ingredient on hand shows under "You already have" in the detail (AC-4.3)', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/ingredients' });
    await tid(page, 'ingredient-lentils').click();
    for (let i = 0; i < 4; i += 1) await next(page);
    await expect(tid(page, 'results-list')).toBeVisible();
    await tid(page, 'recipe-card-lentil-soup').click();
    await expect(tid(page, 'have-item-lentils')).toBeVisible();
    await expect(tid(page, 'buy-item-lentils')).toHaveCount(0);
  });
});

test.describe('equipment screen (AC-5.x)', () => {
  test('five buttons, multi-select, zero selection allowed', async ({ page }) => {
    await gotoApp(page, { seed: 'empty', hash: '/equipment' });
    await expect(tid(page, 'screen-equipment')).toBeVisible();
    for (const id of ['airFryer', 'oven', 'microwave', 'pot', 'pan']) {
      await expect(tid(page, `equipment-${id}`)).toBeVisible();
      await expect(tid(page, `equipment-${id}`)).toHaveAttribute('aria-pressed', 'false');
    }
    await expect(tid(page, 'next-button')).toBeEnabled();
    await toggleEquipment(page, 'oven');
    await toggleEquipment(page, 'pan');
    await expect(tid(page, 'equipment-oven')).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'equipment-pan')).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'equipment-pot')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a recipe needing the oven is absent without the oven and present with it (AC-5.2)', async ({ page }) => {
    // lamb-mandi-oven needs the oven; family-allergy has every appliance, lunch-basic only pot and pan.
    await gotoSeedResults(page, 'family-allergy');
    await expect(tid(page, 'recipe-card-lamb-mandi-oven')).toHaveCount(1);
    await gotoSeedResults(page, 'lunch-basic');
    await expect(tid(page, 'recipe-card-lamb-mandi-oven')).toHaveCount(0);
  });
});

test.describe('budget screen (AC-7.x)', () => {
  test('accessible slider, +/- by 5, clamped at both ends', async ({ page }) => {
    await gotoApp(page, { seed: 'light-meals', hash: '/budget' });
    const slider = tid(page, 'budget-slider');
    await expect(slider).toHaveAttribute('min', '20');
    await expect(slider).toHaveAttribute('max', '1000');
    await expect(slider).toHaveAttribute('step', '5');
    await expect(slider).toHaveAttribute('aria-valuemin', '20');
    await expect(slider).toHaveAttribute('aria-valuemax', '1000');
    await expect(slider).toHaveAttribute('aria-valuenow', '50');
    await expect(page.getByRole('slider')).toHaveAccessibleName(/\S/);
    await expect(tid(page, 'budget-value')).toContainText('50');
    await tid(page, 'budget-plus').click();
    await expect(slider).toHaveAttribute('aria-valuenow', '55');
    await tid(page, 'budget-minus').click();
    await tid(page, 'budget-minus').click();
    await expect(slider).toHaveAttribute('aria-valuenow', '45');
    await slider.focus();
    await page.keyboard.press('Home');
    await expect(slider).toHaveAttribute('aria-valuenow', '20');
    await expect(tid(page, 'budget-minus')).toBeDisabled();
    await page.keyboard.press('End');
    await expect(slider).toHaveAttribute('aria-valuenow', '1000');
    await expect(tid(page, 'budget-plus')).toBeDisabled();
    await expect(tid(page, 'budget-value')).toContainText('1000');
  });

  test('the default budget is 100 on a fresh run', async ({ page }) => {
    await startWizard(page, 'en');
    await selectMeals(page, ['lunch']);
    for (let i = 0; i < 5; i += 1) await next(page);
    await expect(tid(page, 'screen-budget')).toBeVisible();
    await expect(tid(page, 'budget-slider')).toHaveAttribute('aria-valuenow', '100');
    await expect(tid(page, 'budget-value')).toContainText('100');
  });

  test('typing a value off the 5 SAR grid snaps to the grid', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/budget' });
    await tid(page, 'budget-slider').fill('233');
    const now = Number(await tid(page, 'budget-slider').getAttribute('aria-valuenow'));
    expect(now % 5).toBe(0);
    expect(now).toBeGreaterThanOrEqual(230);
    expect(now).toBeLessThanOrEqual(235);
  });

  test('a smaller budget removes a recipe that costs more (budget filter)', async ({ page }) => {
    // family-allergy has budget 300; lamb-mandi-oven misses 29.04 SAR, hummus 11.19 SAR.
    await gotoSeedResults(page, 'family-allergy');
    await expect(tid(page, 'recipe-card-lamb-mandi-oven')).toHaveCount(1);
    await tid(page, 'back-button').click();
    await expect(tid(page, 'screen-budget')).toBeVisible();
    await setBudgetAndNext(page, 25);
    await expect(tid(page, 'results-list')).toBeVisible();
    await expect(tid(page, 'recipe-card-lamb-mandi-oven')).toHaveCount(0);
    await expect(tid(page, 'recipe-card-hummus')).toHaveCount(1);
  });
});

async function setBudgetAndNext(page: import('@playwright/test').Page, value: number): Promise<void> {
  await tid(page, 'budget-slider').fill(String(value));
  await expect(tid(page, 'budget-slider')).toHaveAttribute('aria-valuenow', String(value));
  await next(page);
}
