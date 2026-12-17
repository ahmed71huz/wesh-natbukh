/**
 * FILE: tests/e2e/language.spec.ts
 * PURPOSE: Language and direction rules AC-1.1 to AC-1.5 at 375x667.
 * USED BY: `npm run test:e2e` (project mobile-375).
 */
import { expect, test, type Page } from '@playwright/test';
import { recipes } from './helpers/expected';
import {
  ARABIC_SCRIPT,
  centreX,
  gotoApp,
  gotoSeedResults,
  next,
  resultIds,
  startWizard,
  textWithoutLangButtons,
  tid,
} from './helpers/app';

async function expectNoArabic(page: Page, where: string): Promise<void> {
  const text = await textWithoutLangButtons(page);
  expect(ARABIC_SCRIPT.test(text), `Arabic script left on ${where}: ${text.slice(0, 200)}`).toBe(false);
}

test.describe('language and direction (AC-1.x)', () => {
  test('AC-1.1: first load is Arabic, right-to-left, with an Arabic title', async ({ page }) => {
    await gotoApp(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    expect(ARABIC_SCRIPT.test(await page.title())).toBe(true);
    await expect(tid(page, 'lang-ar')).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'lang-en')).toHaveAttribute('aria-pressed', 'false');
  });

  test('AC-1.2: English sets lang/dir and no Arabic script is left except the language button', async ({ page }) => {
    await gotoApp(page);
    await tid(page, 'lang-menu').click();
    await tid(page, 'lang-en').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await tid(page, 'lang-menu').click();
    await expect(tid(page, 'lang-ar')).toHaveAttribute('lang', 'ar');
    expect(ARABIC_SCRIPT.test(await tid(page, 'lang-ar').innerText())).toBe(true);
    expect(ARABIC_SCRIPT.test(await page.title())).toBe(false);
    await expectNoArabic(page, 'welcome');
  });

  test('AC-1.2: English on every screen, including data names, results and detail', async ({ page }) => {
    await startWizard(page, 'en');
    await expectNoArabic(page, 'meal');
    await tid(page, 'meal-lunch').click();
    await tid(page, 'meal-breakfast').click();
    await tid(page, 'meal-dinner').click();
    await tid(page, 'meal-snack').click();
    await next(page);
    await expect(tid(page, 'screen-people')).toBeVisible();
    await expectNoArabic(page, 'people');
    await next(page);
    await expect(tid(page, 'screen-ingredients')).toBeVisible();
    await expect(tid(page, 'ingredient-rice')).toBeVisible();
    await expectNoArabic(page, 'ingredients');
    await next(page);
    await expect(tid(page, 'screen-equipment')).toBeVisible();
    await expectNoArabic(page, 'equipment');
    await tid(page, 'equipment-pot').click();
    await tid(page, 'equipment-pan').click();
    await next(page);
    await expect(tid(page, 'screen-allergies')).toBeVisible();
    await expectNoArabic(page, 'allergies');
    await next(page);
    await expect(tid(page, 'screen-budget')).toBeVisible();
    await expectNoArabic(page, 'budget');
    await tid(page, 'budget-slider').fill('300');
    await next(page);
    await expect(tid(page, 'results-list')).toBeVisible();
    await expectNoArabic(page, 'results');
    // Recipe names on the cards are English.
    const names = await page.locator('[data-testid="card-name"]').allInnerTexts();
    expect(names.length).toBeGreaterThan(5);
    for (const n of names) expect(ARABIC_SCRIPT.test(n), `card name "${n}"`).toBe(false);
    await tid(page, 'recipe-card-mujaddara').click();
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    await expectNoArabic(page, 'detail');
  });

  test('AC-1.2: no Arabic script in the English name of any recipe in the data', () => {
    for (const r of recipes) expect(ARABIC_SCRIPT.test(r.name.en), r.id).toBe(false);
  });

  test('AC-1.3: Arabic sets rtl and shows no English words on the screens except the language button', async ({ page }) => {
    await startWizard(page, 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const latin = /[A-Za-z]{2,}/;
    const check = async (where: string): Promise<void> => {
      const text = (await textWithoutLangButtons(page));
      expect(latin.test(text), `English words on ${where}: ${text.slice(0, 300)}`).toBe(false);
    };
    await check('meal');
    await tid(page, 'meal-lunch').click();
    await next(page);
    await check('people');
    await next(page);
    await expect(tid(page, 'ingredient-rice')).toBeVisible();
    await check('ingredients');
    await next(page);
    await check('equipment');
    await next(page);
    await check('allergies');
    await next(page);
    await check('budget');
    await next(page);
    await expect(tid(page, 'results-list')).toBeVisible();
    await check('results');
    await page.locator('[data-testid^="recipe-card-"]').first().click();
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    await check('detail');
  });

  test('AC-1.3: Arabic card names are Arabic script', async ({ page }) => {
    await gotoSeedResults(page, 'lunch-basic');
    const names = await page.locator('[data-testid="card-name"]').allInnerTexts();
    expect(names.length).toBe((await resultIds(page)).length);
    for (const n of names) expect(ARABIC_SCRIPT.test(n), `card name "${n}"`).toBe(true);
  });

  test('AC-1.4: the language stays on every screen and when going back', async ({ page }) => {
    await startWizard(page, 'en');
    await tid(page, 'meal-lunch').click();
    await next(page);
    await next(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await tid(page, 'back-button').click();
    await tid(page, 'back-button').click();
    await tid(page, 'back-button').click();
    await expect(tid(page, 'screen-welcome')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(tid(page, 'lang-en')).toHaveAttribute('aria-pressed', 'true');
  });

  test('AC-1.5: back button sits at the inline-start side (right in Arabic, left in English)', async ({ page }) => {
    for (const lang of ['ar', 'en'] as const) {
      await startWizard(page, lang);
      const width = page.viewportSize()?.width ?? 375;
      const x = await centreX(tid(page, 'back-button'));
      if (lang === 'ar') expect(x).toBeGreaterThan(width / 2);
      else expect(x).toBeLessThan(width / 2);
      // The step text is on the opposite side of the back button.
      const stepBox = await tid(page, 'step-indicator').boundingBox();
      const backBox = await tid(page, 'back-button').boundingBox();
      expect(stepBox && backBox).toBeTruthy();
      if (stepBox && backBox) {
        if (lang === 'ar') expect(backBox.x).toBeGreaterThan(stepBox.x);
        else expect(backBox.x).toBeLessThan(stepBox.x);
      }
    }
  });

  test('AC-1.5: choice grids flow right-to-left in Arabic and left-to-right in English', async ({ page }) => {
    for (const lang of ['ar', 'en'] as const) {
      await startWizard(page, lang);
      const first = await centreX(tid(page, 'meal-breakfast'));
      const second = await centreX(tid(page, 'meal-lunch'));
      if (lang === 'ar') expect(first).toBeGreaterThan(second);
      else expect(first).toBeLessThan(second);
    }
  });

  test('AC-1.5: the back arrow points the way back (mirrored in Arabic)', async ({ page }) => {
    const transforms: Record<string, string> = {};
    for (const lang of ['ar', 'en'] as const) {
      await startWizard(page, lang);
      transforms[lang] = await tid(page, 'back-button').locator('svg').first().evaluate((el) => getComputedStyle(el).transform);
    }
    expect(transforms['ar']).not.toBe(transforms['en']);
  });
});
