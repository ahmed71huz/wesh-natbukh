/**
 * FILE: tests/e2e/dishes.spec.ts
 * PURPOSE: "I want a specific meal": search, open, change people, see allergens and send by WhatsApp.
 * USED BY: `npm run test:e2e` (project mobile-375).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { gotoApp, textWithoutLangButtons, tid } from './helpers/app';
import { recipes } from './helpers/expected';

async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test('Arabic: search for kabsa, open it, change people and get a WhatsApp link', async ({ page }) => {
  await gotoApp(page);
  await tid(page, 'dishes-button').click();
  await expect(tid(page, 'screen-dishes')).toBeVisible();
  await expect(page.locator('[data-testid="dishes-list"] a')).toHaveCount(recipes.length);
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  await tid(page, 'dishes-search').fill('كبسه');
  await tid(page, 'dish-chicken-kabsa').click();
  await expect(tid(page, 'recipe-detail')).toBeVisible();
  await expect(tid(page, 'dish-allergens')).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  const total = async () => Number(await tid(page, 'buy-total').getAttribute('data-cost'));
  const forTwo = await total();
  await tid(page, 'adults-plus').click();
  await tid(page, 'adults-plus').click();
  expect(await total()).toBeCloseTo(forTwo * 2, 6);

  const href = await tid(page, 'share-button').getAttribute('href');
  const text = new URL(href ?? '').searchParams.get('text') ?? '';
  expect(text).toContain(recipes.find((r) => r.id === 'chicken-kabsa')?.name.ar ?? 'missing');

  await tid(page, 'back-button').click();
  await expect(tid(page, 'screen-dishes')).toBeVisible();
  await tid(page, 'dishes-search').fill('لازانيا');
  await expect(tid(page, 'dishes-empty')).toBeVisible();
});

test('English: the list and a meal page have no Arabic left', async ({ page }) => {
  await gotoApp(page);
  await tid(page, 'lang-menu').click();
  await tid(page, 'lang-en').click();
  await tid(page, 'dishes-button').click();
  await tid(page, 'dishes-search').fill('kabsa');
  expect(/[؀-ۿ]/.test(await textWithoutLangButtons(page))).toBe(false);
  await tid(page, 'dish-chicken-kabsa').click();
  await expect(tid(page, 'recipe-detail')).toBeVisible();
  expect(/[؀-ۿ]/.test(await textWithoutLangButtons(page))).toBe(false);
});

test('a meal with something the user excluded is marked, warned about, and the message says what it contains', async ({ page }) => {
  // This seed excludes dairy and nuts. Kabsa has nuts (and no dairy).
  await gotoApp(page, { seed: 'family-allergy' });
  await tid(page, 'dishes-button').click();
  await expect(tid(page, 'dish-excluded-chicken-kabsa')).toContainText('مكسرات');
  await expect(tid(page, 'dish-excluded-chicken-kabsa')).not.toContainText('ألبان');
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  await tid(page, 'dish-chicken-kabsa').click();
  await expect(tid(page, 'dish-excluded-warning')).toContainText('مكسرات');
  await expect(tid(page, 'dish-excluded-warning')).not.toContainText('ألبان');
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  const href = await tid(page, 'share-button').getAttribute('href');
  const text = new URL(href ?? '').searchParams.get('text') ?? '';
  expect(text).toContain('تحتوي على: دجاج، بصل، مكسرات');
});

test('with nothing excluded there is no mark and no warning', async ({ page }) => {
  await gotoApp(page);
  await tid(page, 'dishes-button').click();
  await expect(tid(page, 'dish-chicken-kabsa')).toBeVisible();
  await expect(page.locator('[data-testid^="dish-excluded-"]')).toHaveCount(0);
  await tid(page, 'dish-chicken-kabsa').click();
  await expect(tid(page, 'dish-allergens')).toContainText('مكسرات');
  await expect(tid(page, 'dish-excluded-warning')).toHaveCount(0);
});

test('the message can be sent in Hindi while the screen stays Arabic', async ({ page }) => {
  await gotoApp(page);
  await tid(page, 'dishes-button').click();
  await tid(page, 'dish-chicken-kabsa').click();
  await tid(page, 'share-lang-menu').click();
  await tid(page, 'share-lang-hi').click();
  await expect(tid(page, 'share-lang-hi')).toHaveAttribute('aria-pressed', 'true');
  const href = await tid(page, 'share-button').getAttribute('href');
  const text = new URL(href ?? '').searchParams.get('text') ?? '';
  expect(text).toContain('चिकन कबसा');
  expect(text).toContain('प्याज़');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);
});
