/**
 * FILE: tests/e2e/shift.spec.ts
 * PURPOSE: Layout-shift gate (L-55, L-62): the raw sum of ALL layout-shift entries, including the ones the browser
 *          marks hadRecentInput, must be at most 0.001 for toggles, steppers, the slider, route changes, opening and
 *          closing a recipe, and results in every data state, at 375px, in both languages.
 * USED BY: `npm run test:e2e` (project mobile-375: NO touch emulation, so entries are not hidden).
 *
 * BEGINNER NOTES
 * - A "layout shift" is when something already on screen jumps because other things appeared or resized.
 * - Normal CLS ignores shifts that happen right after a click (hadRecentInput). We add them up anyway, because a
 *   click that moves the page is exactly the bug we want to catch.
 * - EXCLUDED ON PURPOSE: switching language. It changes every text and the writing direction, so everything
 *   re-lays out. ARCHITECTURE section 9 documents this exception. The language buttons are only clicked here
 *   BEFORE the measurement starts (inside openScreen, then the counter is reset).
 */
import { expect, test, type Page } from '@playwright/test';
import {
  LANGS,
  SEED_IDS,
  SHIFT_LIMIT,
  WIZARD_SCREENS,
  installShiftObserver,
  measureShift,
  openScreen,
  readShift,
  resetShift,
  shiftMessage,
  waitForScreen,
  walkWizard,
} from './helpers/quality';

test.beforeEach(async ({ page }) => {
  await installShiftObserver(page);
});

async function expectNoShift(page: Page, label: string, action: () => Promise<void>): Promise<void> {
  const r = await measureShift(page, action);
  expect(r.sum, shiftMessage(label, r)).toBeLessThanOrEqual(SHIFT_LIMIT);
}

test('self-check: the observer really sees a shift and counts hadRecentInput entries', async ({ page }) => {
  await openScreen(page, { seed: 'lunch-basic', lang: 'en', hash: '#/meal', screen: 'meal' });
  const r = await measureShift(page, async () => {
    // Push the heading down on purpose, right after a real click so hadRecentInput is true.
    await page.getByTestId('meal-lunch').click();
    await page.evaluate(() => {
      const h = document.getElementById('screen-heading');
      if (h) h.style.marginBlockEnd = '120px';
    });
  });
  expect(r.sum).toBeGreaterThan(SHIFT_LIMIT);
});

for (const lang of LANGS) {
  test.describe(`layout shift (${lang})`, () => {
    test.setTimeout(120_000);

    test('meal, equipment and allergen buttons', async ({ page }) => {
      await openScreen(page, { seed: 'empty', lang, hash: '#/meal', screen: 'meal' });
      await expectNoShift(page, 'meal toggles', async () => {
        for (const id of ['meal-breakfast', 'meal-lunch', 'meal-dinner', 'meal-snack', 'meal-snack', 'meal-lunch']) {
          await page.getByTestId(id).click();
        }
      });
      await page.evaluate(() => {
        window.location.hash = '#/equipment';
      });
      await waitForScreen(page, 'equipment');
      await resetShift(page);
      await expectNoShift(page, 'equipment toggles', async () => {
        for (const id of ['airFryer', 'oven', 'microwave', 'pot', 'pan', 'pot', 'oven']) {
          await page.getByTestId(`equipment-${id}`).click();
        }
      });
      await page.evaluate(() => {
        window.location.hash = '#/allergies';
      });
      await waitForScreen(page, 'allergies');
      const tags = page.locator('button[data-testid^="allergy-"]');
      const n = await tags.count();
      expect(n).toBeGreaterThan(5);
      await expectNoShift(page, 'allergen toggles', async () => {
        for (let i = 0; i < n; i++) await tags.nth(i).click();
        for (let i = 0; i < n; i += 2) await tags.nth(i).click();
      });
    });

    test('ingredient buttons (long list, every one toggled on then off)', async ({ page }) => {
      await openScreen(page, { seed: 'empty', lang, hash: '#/ingredients', screen: 'ingredients' });
      const buttons = page.locator('button[data-testid^="ingredient-"]');
      const n = await buttons.count();
      expect(n).toBeGreaterThan(40);
      await expectNoShift(page, `ingredients on (${n})`, async () => {
        for (let i = 0; i < n; i++) await buttons.nth(i).click();
      });
      await expectNoShift(page, 'ingredients off', async () => {
        for (let i = 0; i < n; i++) await buttons.nth(i).click();
      });
    });

    test('steppers, including the limit and minimum hints', async ({ page }) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/people', screen: 'people' });
      await expectNoShift(page, 'steppers', async () => {
        for (let i = 0; i < 6; i++) await page.getByTestId('adults-plus').click({ force: true });
        for (let i = 0; i < 6; i++) await page.getByTestId('children-plus').click({ force: true });
        for (let i = 0; i < 6; i++) await page.getByTestId('children-minus').click({ force: true });
        for (let i = 0; i < 6; i++) await page.getByTestId('adults-minus').click({ force: true });
        await page.getByTestId('children-plus').click();
        await page.getByTestId('adults-plus').click();
      });
    });

    test('slider drag', async ({ page }) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/budget', screen: 'budget' });
      const slider = page.getByTestId('budget-slider');
      const box = await slider.boundingBox();
      expect(box).not.toBeNull();
      if (!box) return;
      await expectNoShift(page, 'slider drag', async () => {
        const y = box.y + box.height / 2;
        await page.mouse.move(box.x + box.width * 0.5, y);
        await page.mouse.down();
        for (const f of [0.1, 0.3, 0.7, 0.95, 0.4, 0.02]) {
          await page.mouse.move(box.x + box.width * f, y, { steps: 6 });
        }
        await page.mouse.up();
      });
    });

    test('slider keyboard and plus/minus buttons', async ({ page }) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/budget', screen: 'budget' });
      const slider = page.getByTestId('budget-slider');
      await expectNoShift(page, 'slider keyboard', async () => {
        await slider.focus();
        for (const key of ['ArrowRight', 'ArrowRight', 'PageUp', 'End', 'Home', 'ArrowLeft']) await page.keyboard.press(key);
      });
      await expectNoShift(page, 'budget plus/minus', async () => {
        for (let i = 0; i < 4; i++) await page.getByTestId('budget-plus').click();
        for (let i = 0; i < 2; i++) await page.getByTestId('budget-minus').click();
        // Down to the minimum and up to the maximum, where a button becomes disabled.
        await slider.focus();
        await page.keyboard.press('End');
        await page.getByTestId('budget-minus').click();
        await page.keyboard.press('Home');
      });
    });

    test('route changes: seeded load of every screen has zero shift from first paint', async ({ page }) => {
      for (const s of WIZARD_SCREENS) {
        await page.goto(`/?seed=lunch-basic${s.hash}`);
        await waitForScreen(page, s.name);
        const r = await readShift(page);
        expect(r.sum, shiftMessage(`seeded load ${s.name}`, r)).toBeLessThanOrEqual(SHIFT_LIMIT);
      }
    });

    for (const seed of SEED_IDS) {
      test(`results data state "${seed}": seeded load and route change have zero shift`, async ({ page }) => {
        await page.goto(`/?seed=${seed}#/results`);
        await waitForScreen(page, 'results');
        const loaded = await readShift(page);
        expect(loaded.sum, shiftMessage(`${seed} load`, loaded)).toBeLessThanOrEqual(SHIFT_LIMIT);
        if (seed === 'empty') {
          await expect(page.getByTestId('results-empty')).toBeVisible();
        } else {
          await expect(page.getByTestId('results-list')).toBeVisible();
        }
        // Route change into results from the budget screen, in this language.
        await openScreen(page, { seed, lang, hash: '#/budget', screen: 'budget' });
        await expectNoShift(page, `${seed} budget -> results`, async () => {
          await page.getByTestId('next-button').click();
          await waitForScreen(page, 'results');
        });
      });
    }

    test('wizard through the UI: Welcome to Results to detail, every step', async ({ page }) => {
      const problems: string[] = [];
      let first = true;
      await walkWizard(page, lang, async (name) => {
        if (first) {
          // The first visit is Welcome after the language click. Start counting from here (language switch is excluded).
          first = false;
          await resetShift(page);
          return;
        }
        const r = await readShift(page);
        if (r.sum > SHIFT_LIMIT) problems.push(shiftMessage(`into ${name}`, r));
        await resetShift(page);
      });
      expect(problems, problems.join('\n')).toEqual([]);
    });

    test('open and close a recipe: card, Back button, browser back', async ({ page }) => {
      await openScreen(page, { seed: 'family-allergy', lang, hash: '#/results', screen: 'results' });
      const card = page.locator('[data-testid^="recipe-card-"]').first();
      await expectNoShift(page, 'open detail', async () => {
        await card.click();
        await waitForScreen(page, 'recipe');
      });
      await expectNoShift(page, 'close detail with Back button', async () => {
        await page.getByTestId('back-button').click();
        await waitForScreen(page, 'results');
      });
      await expectNoShift(page, 'reopen and browser back', async () => {
        await page.locator('[data-testid^="recipe-card-"]').first().click();
        await waitForScreen(page, 'recipe');
        await page.goBack();
        await waitForScreen(page, 'results');
      });
    });

    test('recipe not found: back to results button', async ({ page }) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/recipe/no-such-recipe', screen: 'recipe' });
      await expectNoShift(page, 'not found -> results', async () => {
        await page.getByTestId('back-to-results-button').click();
        await waitForScreen(page, 'results');
      });
    });
  });
}
