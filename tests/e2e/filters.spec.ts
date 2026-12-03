/**
 * FILE: tests/e2e/filters.spec.ts
 * PURPOSE: Allergen exclusion (AC-6.x), results list rules (AC-8.x), recipe detail (AC-9.x) and the empty state
 *          (AC-10.x) at 375x667.
 * USED BY: `npm run test:e2e` (project mobile-375).
 */
import { expect, test, type Page } from '@playwright/test';
import {
  allergenTags,
  anyNeedsReview,
  expectedRecipeIds,
  missingCostById,
  pricesLastUpdated,
  recipes,
} from './helpers/expected';
import {
  gotoApp,
  gotoSeedResults,
  gotoSeedResultsIn,
  loadScenarios,
  next,
  resultIds,
  runWizard,
  tid,
  toggleAllergen,
  toggleIngredient,
} from './helpers/app';

const scenarios = loadScenarios();
const STAPLES = ['salt', 'pepper', 'oil', 'water'];

test.describe('allergen exclusion (AC-6.x)', () => {
  test('the notice is visible without scrolling on the allergy screen at 375x667 (AC-6.5)', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/allergies' });
    await expect(tid(page, 'screen-allergies')).toBeVisible();
    await expect(tid(page, 'allergy-notice')).toBeInViewport();
    await expect(tid(page, 'allergy-notice')).toHaveText(/\S/);
  });

  test('every tag in allergens.json has a button', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/allergies' });
    for (const tag of allergenTags) await expect(tid(page, `allergy-${tag.id}`)).toHaveCount(1);
  });

  for (const tag of allergenTags) {
    test(`excluding only "${tag.id}" leaves no recipe that carries it (AC-6.2)`, async ({ page }) => {
      // family-allergy: every meal, every appliance, budget 300, 2 adults + 2 children, excludes dairy and nuts.
      await gotoApp(page, { seed: 'family-allergy', hash: '/allergies' });
      await expect(tid(page, 'allergy-dairy')).toHaveAttribute('aria-pressed', 'true');
      await toggleAllergen(page, 'dairy');
      await toggleAllergen(page, 'nuts');
      await expect(tid(page, 'allergy-dairy')).toHaveAttribute('aria-pressed', 'false');
      await toggleAllergen(page, tag.id);
      await expect(tid(page, `allergy-${tag.id}`)).toHaveAttribute('aria-pressed', 'true');
      await next(page);
      await next(page);
      await expect(tid(page, 'screen-results')).toBeVisible();
      await expect(tid(page, 'results-list').or(tid(page, 'results-empty'))).toBeVisible();
      const ids = await resultIds(page);
      for (const id of ids) {
        const recipe = recipes.find((r) => r.id === id);
        expect(recipe, `unknown recipe ${id}`).toBeDefined();
        expect(recipe?.allergens, `${id} carries ${tag.id}`).not.toContain(tag.id);
      }
      // Exact order too: equal costs fall back to the Arabic name (AC-8.3).
      const expected = expectedRecipeIds({
        meals: ['breakfast', 'lunch', 'dinner', 'snack'], adults: 2, children: 2, onHand: [],
        equipment: ['airFryer', 'oven', 'microwave', 'pot', 'pan'], excluded: [tag.id], budget: 300, lang: 'ar',
      });
      expect(ids).toEqual(expected);
      const costs = await page.locator('[data-testid="card-cost"]').evaluateAll((els) =>
        els.map((e) => Number(e.getAttribute('data-cost'))),
      );
      const expectedCosts = expected.map((id) => missingCostById(id, { adults: 2, children: 2, onHand: [] }));
      costs.forEach((c, i) => expect(c).toBeCloseTo(expectedCosts[i] ?? Number.NaN, 6));
    });
  }

  test('an excluded allergen stays excluded even when the ingredient is on hand (AC-6.3)', async ({ page }) => {
    // saleeg contains dairy (milk). Put milk on hand and exclude dairy: saleeg must stay hidden.
    const saleeg = recipes.find((r) => r.id === 'saleeg');
    expect(saleeg?.allergens).toContain('dairy');
    await gotoApp(page, { seed: 'lunch-basic', hash: '/ingredients' });
    await toggleIngredient(page, 'milk');
    await next(page);
    await next(page);
    await toggleAllergen(page, 'dairy');
    await next(page);
    await next(page);
    await expect(tid(page, 'results-list')).toBeVisible();
    await expect(tid(page, 'recipe-card-saleeg')).toHaveCount(0);
  });
});

test.describe('results list (AC-8.x)', () => {
  test('cards sorted by missing cost, data-cost correct, approximate label and rounded SAR (Arabic)', async ({ page }) => {
    await gotoSeedResults(page, 'family-allergy');
    const cards = page.locator('[data-testid^="recipe-card-"]');
    const n = await cards.count();
    expect(n).toBe(scenarios.seeds['family-allergy']?.expected.length);
    const costs = await page.locator('[data-testid="card-cost"]').evaluateAll((els) =>
      els.map((e) => Number(e.getAttribute('data-cost'))),
    );
    expect(costs).toHaveLength(n);
    for (let i = 1; i < costs.length; i += 1) expect(costs[i]).toBeGreaterThanOrEqual(costs[i - 1] ?? 0);
    const ids = await resultIds(page);
    ids.forEach((id, i) => {
      const exp = missingCostById(id, { adults: 2, children: 2, onHand: [] });
      expect(costs[i]).toBeCloseTo(exp, 6);
    });
    await expect(cards.first()).toContainText('تقريب');
    await expect(cards.first().getByTestId('card-name')).toHaveText(/\S/);
    await expect(cards.first().getByTestId('card-meals')).toHaveText(/\S/);
    // The shown number is the whole-SAR rounding of data-cost.
    const firstCost = costs[0] ?? 0;
    await expect(cards.first().getByTestId('card-cost')).toContainText(String(Math.round(firstCost)));
  });

  test('English: label says approximate and the card has a meal type label', async ({ page }) => {
    await gotoSeedResultsIn(page, 'light-meals', 'en');
    const first = page.locator('[data-testid^="recipe-card-"]').first();
    await expect(first).toContainText(/approximate/i);
    await expect(first).toContainText(/SAR/);
    await expect(first.getByTestId('card-meals')).toHaveText(/Breakfast|Snack/);
    expect(await resultIds(page)).toEqual(scenarios.seeds['light-meals']?.expected);
  });

  test('prices-updated shows the date from prices.json and the sample notice is visible (AC-8.4, AC-8.5)', async ({ page }) => {
    await gotoSeedResultsIn(page, 'lunch-basic', 'en');
    const [year, , day] = pricesLastUpdated.split('-');
    await expect(tid(page, 'prices-updated')).toContainText(year ?? '');
    await expect(tid(page, 'prices-updated')).toContainText(String(Number(day)));
    await expect(tid(page, 'prices-updated')).toContainText(/November/);
    expect(pricesLastUpdated).toBe('2026-11-28');
    await expect(tid(page, 'prices-updated')).toContainText('28');
    expect(anyNeedsReview).toBe(true);
    await expect(tid(page, 'sample-prices-notice')).toBeVisible();
    await expect(tid(page, 'allergy-notice')).toHaveCount(1);
    await tid(page, 'allergy-notice').scrollIntoViewIfNeeded();
    await expect(tid(page, 'allergy-notice')).toBeVisible();
  });

  test('prices-updated and the sample notice also show in Arabic with Western digits', async ({ page }) => {
    await gotoSeedResults(page, 'lunch-basic');
    await expect(tid(page, 'prices-updated')).toContainText('2026');
    await expect(tid(page, 'prices-updated')).toContainText('28');
    await expect(tid(page, 'sample-prices-notice')).toBeVisible();
  });

  test('a recipe with nothing missing shows "You have everything" and cost 0 (AC-8.2)', async ({ page }) => {
    // mujaddara: put every non-staple ingredient on hand.
    const mujaddara = recipes.find((r) => r.id === 'mujaddara');
    expect(mujaddara).toBeDefined();
    await gotoApp(page, { seed: 'lunch-basic', hash: '/ingredients' });
    for (const line of mujaddara?.ingredients ?? []) {
      if (!STAPLES.includes(line.ingredientId)) await toggleIngredient(page, line.ingredientId);
    }
    for (let i = 0; i < 4; i += 1) await next(page);
    await expect(tid(page, 'results-list')).toBeVisible();
    const card = tid(page, 'recipe-card-mujaddara');
    await expect(card.getByTestId('card-have-everything')).toBeVisible();
    await expect(card.getByTestId('card-cost')).toHaveAttribute('data-cost', '0');
    await expect(card.getByTestId('card-cost')).toContainText('0');
    // Sorted first because nothing is missing.
    expect((await resultIds(page))[0]).toBe('mujaddara');
    await card.click();
    await expect(tid(page, 'buy-list')).toHaveCount(0);
    await expect(tid(page, 'buy-total')).toHaveAttribute('data-cost', '0');
  });
});

test.describe('recipe detail (AC-9.x)', () => {
  test('sections, rows, staples at home, equipment, people, steps, notice', async ({ page }) => {
    await gotoSeedResultsIn(page, 'lunch-basic', 'en');
    await tid(page, 'recipe-card-mujaddara').click();
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    await expect(tid(page, 'screen-heading')).toHaveText('Mujaddara');
    const recipe = recipes.find((r) => r.id === 'mujaddara');
    expect(recipe).toBeDefined();
    const nonStaple = (recipe?.ingredients ?? []).filter((l) => !STAPLES.includes(l.ingredientId));
    const staples = (recipe?.ingredients ?? []).filter((l) => STAPLES.includes(l.ingredientId));
    await expect(tid(page, 'buy-list')).toBeVisible();
    for (const line of nonStaple) {
      const row = tid(page, `buy-item-${line.ingredientId}`);
      await expect(row).toBeVisible();
      await expect(row.getByTestId('buy-cost')).toHaveAttribute('data-cost', /\d/);
      await expect(row).toContainText(/SAR/);
    }
    for (const line of staples) {
      const row = tid(page, `have-item-${line.ingredientId}`);
      await expect(row).toBeVisible();
      await expect(row).toContainText('At home');
      await expect(row).not.toContainText('SAR');
      await expect(tid(page, `buy-item-${line.ingredientId}`)).toHaveCount(0);
    }
    await expect(tid(page, 'people-used')).toContainText('Adults: 2');
    await expect(tid(page, 'people-used')).toContainText('Children: 0');
    await expect(tid(page, 'meals-used')).toHaveText(/Lunch/);
    await expect(tid(page, 'equipment-used')).toContainText('Pot');
    const steps = await tid(page, 'steps-list').locator('li').count();
    expect(steps).toBeGreaterThanOrEqual(3);
    expect(steps).toBeLessThanOrEqual(6);
    await expect(tid(page, 'allergy-notice')).toHaveCount(1);
  });

  test('total equals the sum of rows and the independent cost, for every recipe of a family run (AC-9.2)', async ({ page }) => {
    const ids = scenarios.seeds['family-allergy']?.expected ?? [];
    expect(ids.length).toBe(20);
    for (const id of ids) {
      await gotoApp(page, { seed: 'family-allergy', hash: `/recipe/${id}` });
      await expect(tid(page, 'recipe-detail')).toBeVisible();
      const total = Number(await tid(page, 'buy-total').getAttribute('data-cost'));
      const rows = await page.locator('[data-testid="buy-cost"]').evaluateAll((els) =>
        els.map((e) => Number(e.getAttribute('data-cost'))),
      );
      const sum = rows.reduce((a, b) => a + b, 0);
      expect(Math.abs(total - sum), `${id} total vs rows`).toBeLessThan(0.01);
      expect(total, `${id} vs naive`).toBeCloseTo(missingCostById(id, { adults: 2, children: 2, onHand: [] }), 6);
      // The shown total is within 1 SAR of the unrounded total.
      const shown = (await tid(page, 'buy-total').innerText()).match(/\d+(?:\.\d+)?/g) ?? [];
      const shownNumber = Number(shown[shown.length - 1] ?? 'NaN');
      expect(Math.abs(shownNumber - total), `${id} shown total`).toBeLessThanOrEqual(1);
      // Staples are always listed as at home, never as something to buy.
      for (const line of recipes.find((r) => r.id === id)?.ingredients ?? []) {
        if (STAPLES.includes(line.ingredientId)) {
          await expect(tid(page, `have-item-${line.ingredientId}`)).toHaveCount(1);
          await expect(tid(page, `buy-item-${line.ingredientId}`)).toHaveCount(0);
        }
      }
    }
  });

  test('children scale the quantities by half a portion each (AC-9.4)', async ({ page }) => {
    // tabbouleh for 2 adults costs X; for 2 adults + 2 children (multiplier 3) it costs 1.5 X.
    const base = missingCostById('tabbouleh', { adults: 2, children: 0, onHand: [] });
    await gotoApp(page, { seed: 'family-allergy', hash: '/recipe/tabbouleh' });
    const withKids = Number(await tid(page, 'buy-total').getAttribute('data-cost'));
    expect(withKids).toBeCloseTo(base * 1.5, 6);
    await gotoApp(page, { seed: 'lunch-basic', hash: '/recipe/tabbouleh' });
    const twoAdults = Number(await tid(page, 'buy-total').getAttribute('data-cost'));
    expect(twoAdults).toBeCloseTo(base, 6);
    expect(withKids / twoAdults).toBeCloseTo(1.5, 6);
  });

  test('an item the user has moves from "buy" to "have" and lowers the total', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/recipe/mujaddara' });
    const before = Number(await tid(page, 'buy-total').getAttribute('data-cost'));
    await expect(tid(page, 'buy-item-lentils')).toBeVisible();
    await gotoApp(page, { seed: 'lunch-basic', hash: '/ingredients' });
    await toggleIngredient(page, 'lentils');
    for (let i = 0; i < 4; i += 1) await next(page);
    await tid(page, 'recipe-card-mujaddara').click();
    await expect(tid(page, 'have-item-lentils')).toBeVisible();
    await expect(tid(page, 'buy-item-lentils')).toHaveCount(0);
    expect(Number(await tid(page, 'buy-total').getAttribute('data-cost'))).toBeLessThan(before);
  });

  test('an unknown recipe id shows the not-found state with a way back', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/recipe/no-such-recipe' });
    await expect(tid(page, 'recipe-not-found')).toBeVisible();
    await tid(page, 'back-to-results-button').click();
    await expect(tid(page, 'screen-results')).toBeVisible();
    await expect(tid(page, 'results-list')).toBeVisible();
  });
});

test.describe('empty state (AC-10.x)', () => {
  test('seed empty: friendly message, no cards, notice, back button, button to budget with selections intact', async ({ page }) => {
    await gotoSeedResults(page, 'empty');
    await expect(tid(page, 'results-empty')).toBeVisible();
    expect(await resultIds(page)).toEqual([]);
    await expect(tid(page, 'results-list')).toHaveCount(0);
    await expect(tid(page, 'allergy-notice')).toBeVisible();
    await expect(tid(page, 'back-button')).toBeVisible();
    await tid(page, 'change-choices-button').click();
    await expect(tid(page, 'screen-budget')).toBeVisible();
    await expect(tid(page, 'budget-slider')).toHaveAttribute('aria-valuenow', '20');
    // Selections made earlier are intact: walk back to the people screen.
    await backUntil(page, 'screen-people');
    await expect(tid(page, 'adults-value')).toHaveText('6');
    await backUntil(page, 'screen-meal');
    for (const m of ['breakfast', 'lunch', 'dinner', 'snack']) {
      await expect(tid(page, `meal-${m}`)).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('empty state reached through the UI; a bigger budget then shows results', async ({ page }) => {
    const s = scenarios.ui['ui-empty-path'];
    expect(s).toBeDefined();
    if (!s) return;
    await runWizard(page, s.choices);
    await expect(tid(page, 'results-empty')).toBeVisible();
    await expect(page.locator('[data-testid^="recipe-card-"]')).toHaveCount(0);
    await tid(page, 'change-choices-button').click();
    await expect(tid(page, 'budget-slider')).toHaveAttribute('aria-valuenow', '20');
    await tid(page, 'budget-slider').fill('1000');
    await next(page);
    await expect(tid(page, 'results-list')).toBeVisible();
    const expected = expectedRecipeIds({ ...s.choices, budget: 1000 });
    expect(await resultIds(page)).toEqual(expected);
  });

  test('English empty state text', async ({ page }) => {
    await gotoSeedResultsIn(page, 'empty', 'en');
    await expect(tid(page, 'results-empty')).toContainText('No meals match your choices');
    await expect(tid(page, 'change-choices-button')).toHaveText('Change budget or choices');
  });
});

/** Press the in-app back button until the given screen shows (at most 10 presses). */
async function backUntil(page: Page, screenId: string): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    if (await tid(page, screenId).isVisible()) return;
    await tid(page, 'back-button').click();
  }
  await expect(tid(page, screenId)).toBeVisible();
}
