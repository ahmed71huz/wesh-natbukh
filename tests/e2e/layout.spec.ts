/**
 * FILE: tests/e2e/layout.spec.ts
 * PURPOSE: Phone-size gates at 375x667: no sideways scrolling and every button, link and slider is at least
 *          44x44 CSS px on every screen and state, in both languages. The allergy notice is visible without scrolling.
 * USED BY: `npm run test:e2e` (project mobile-375, no touch emulation).
 *
 * BEGINNER NOTES
 * - scrollWidth is the real width of the page content. If it is bigger than 375, the user can scroll sideways.
 * - 44 px is the smallest touch target WCAG 2.2 / Apple / Google recommend.
 */
import { expect, test, type Page } from '@playwright/test';
import { LANGS, SEED_IDS, WIZARD_SCREENS, measureLayout, openScreen, waitForScreen, type Lang, type SeedId, type ScreenName } from './helpers/quality';

interface State {
  label: string;
  open: (page: Page, lang: Lang) => Promise<void>;
}

function states(): State[] {
  const list: State[] = [];
  const open = (seed: SeedId, hash: string, screen: ScreenName) => (page: Page, lang: Lang) => openScreen(page, { seed, lang, hash, screen });
  for (const s of WIZARD_SCREENS) {
    list.push({ label: `${s.name} (lunch-basic)`, open: open('lunch-basic', s.hash, s.name) });
  }
  for (const seed of SEED_IDS) list.push({ label: `results (${seed})`, open: open(seed, '#/results', 'results') });
  list.push({ label: 'recipe mujaddara', open: open('lunch-basic', '#/recipe/mujaddara', 'recipe') });
  list.push({ label: 'recipe chicken-kabsa (family)', open: open('family-allergy', '#/recipe/chicken-kabsa', 'recipe') });
  list.push({ label: 'recipe not found', open: open('lunch-basic', '#/recipe/no-such-recipe', 'recipe') });
  list.push({
    label: 'meal with nothing chosen (Next disabled)',
    open: async (page, lang) => {
      await page.goto('/');
      await waitForScreen(page, 'welcome');
      await page.getByTestId('lang-menu').click();
      await page.getByTestId(`lang-${lang}`).click();
      await page.getByTestId('start-button').click();
      await waitForScreen(page, 'meal');
    },
  });
  list.push({
    label: 'people at the maximum (limit hint shown)',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'family-allergy', lang, hash: '#/people', screen: 'people' });
      await page.getByTestId('adults-plus').click();
      await page.getByTestId('adults-plus').click();
    },
  });
  list.push({
    label: 'people at the minimum adults',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'empty', lang, hash: '#/people', screen: 'people' });
      for (let i = 0; i < 5; i++) await page.getByTestId('adults-minus').click();
    },
  });
  list.push({
    label: 'ingredients with many selected',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/ingredients', screen: 'ingredients' });
      const buttons = page.locator('button[data-testid^="ingredient-"]');
      const n = await buttons.count();
      for (let i = 0; i < n; i += 2) await buttons.nth(i).click();
    },
  });
  list.push({
    label: 'budget at the maximum',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/budget', screen: 'budget' });
      await page.getByTestId('budget-slider').focus();
      await page.keyboard.press('End');
      await expect(page.getByTestId('budget-plus')).toBeDisabled();
    },
  });
  list.push({
    label: 'budget at the minimum',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/budget', screen: 'budget' });
      await page.getByTestId('budget-slider').focus();
      await page.keyboard.press('Home');
      await expect(page.getByTestId('budget-minus')).toBeDisabled();
    },
  });
  list.push({
    label: 'data load error',
    open: async (page, lang) => {
      await page.route('**/assets/recipes-*.js', (route) => route.abort());
      await page.goto('/?seed=lunch-basic#/');
      await waitForScreen(page, 'welcome');
      await page.getByTestId('lang-menu').click();
      await page.getByTestId(`lang-${lang}`).click();
      await page.evaluate(() => {
        window.location.hash = '#/results';
      });
      await expect(page.getByTestId('data-error')).toBeVisible();
    },
  });
  return list;
}

test.describe('375px layout', () => {
  test.setTimeout(240_000);
  for (const lang of LANGS) {
    test(`${lang}: no horizontal scroll and every control >= 44x44 on every screen and state`, async ({ page }) => {
      expect(page.viewportSize()).toEqual({ width: 375, height: 667 });
      const problems: string[] = [];
      let measured = 0;
      for (const state of states()) {
        await page.unrouteAll();
        await state.open(page, lang);
        const r = await measureLayout(page);
        measured++;
        expect(r.buttonCount, `${state.label} has controls`).toBeGreaterThan(0);
        if (r.scrollWidth > 375) problems.push(`[${state.label}] scrollWidth ${r.scrollWidth} > 375`);
        for (const small of r.smallTargets) problems.push(`[${state.label}] target under 44px: ${small}`);
      }
      expect(measured).toBeGreaterThanOrEqual(20);
      expect(problems, problems.join('\n')).toEqual([]);
    });

    test(`${lang}: the allergy notice is inside the first viewport on the allergies screen`, async ({ page }) => {
      await openScreen(page, { seed: 'family-allergy', lang, hash: '#/allergies', screen: 'allergies' });
      const box = await page.getByTestId('allergy-notice').first().boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, `notice bottom ${box.y + box.height}`).toBeLessThanOrEqual(667);
      }
      await expect(page.getByTestId('allergy-notice').first()).toBeInViewport({ ratio: 1 });
    });
  }
});
