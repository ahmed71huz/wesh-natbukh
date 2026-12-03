/**
 * FILE: tests/e2e/desktop.spec.ts
 * PURPOSE: The app at 1280x800: centred container with a max width, no overlapping content, readable line width,
 *          and a full run that reaches Results (AC-G1 desktop part).
 * USED BY: `npm run test:e2e` (project desktop-1280).
 */
import { expect, test, type Page } from '@playwright/test';
import { expectedRecipeIds } from './helpers/expected';
import { gotoApp, gotoSeedResults, loadScenarios, resultIds, runWizard, tid } from './helpers/app';

const scenarios = loadScenarios();
const MAX_CONTENT_WIDTH = 640; // the app container is 36rem (576px); allow a small margin

async function expectCentredAndNarrow(page: Page): Promise<void> {
  const box = await tid(page, 'main').boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.width).toBeLessThanOrEqual(MAX_CONTENT_WIDTH);
  expect(box.width).toBeGreaterThan(300);
  const viewport = page.viewportSize()?.width ?? 1280;
  const centre = box.x + box.width / 2;
  expect(Math.abs(centre - viewport / 2)).toBeLessThanOrEqual(12);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(viewport);
}

/** No two of the given elements overlap each other. */
async function expectNoOverlap(page: Page, selector: string): Promise<void> {
  const boxes = await page.locator(selector).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height };
    }),
  );
  expect(boxes.length).toBeGreaterThan(1);
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      if (!a || !b) continue;
      const overlap = a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
      expect(overlap, `${selector} #${i} overlaps #${j}`).toBe(false);
    }
  }
}

test.describe('desktop 1280x800', () => {
  test('Welcome: centred narrow column, language buttons and Start do not overlap', async ({ page }) => {
    await gotoApp(page);
    await expectCentredAndNarrow(page);
    await expectNoOverlap(page, '[data-testid="lang-ar"], [data-testid="lang-en"], [data-testid="start-button"]');
  });

  test('wizard screens keep the same centred column', async ({ page }) => {
    for (const hash of ['/meal', '/people', '/ingredients', '/equipment', '/allergies', '/budget']) {
      await gotoApp(page, { seed: 'lunch-basic', hash });
      await expect(tid(page, 'next-button')).toBeVisible();
      await expectCentredAndNarrow(page);
    }
    await gotoApp(page, { seed: 'lunch-basic', hash: '/meal' });
    await expectNoOverlap(page, '[data-testid^="meal-"]');
    await gotoApp(page, { seed: 'lunch-basic', hash: '/equipment' });
    await expectNoOverlap(page, '[data-testid^="equipment-"]');
    await gotoApp(page, { seed: 'lunch-basic', hash: '/ingredients' });
    await expect(tid(page, 'ingredient-rice')).toBeVisible();
    await expectNoOverlap(page, '[data-testid^="ingredient-"]:not([data-testid^="ingredient-group-"]):not([data-testid="ingredients-selected-count"])');
  });

  test('results: cards are in one centred column with readable width and do not overlap', async ({ page }) => {
    await gotoSeedResults(page, 'lunch-basic');
    await expectCentredAndNarrow(page);
    await expectNoOverlap(page, '[data-testid^="recipe-card-"]');
    const widths = await page.locator('[data-testid^="recipe-card-"]').evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect().width),
    );
    for (const w of widths) expect(w).toBeLessThanOrEqual(MAX_CONTENT_WIDTH);
    const mainBox = await tid(page, 'main').boundingBox();
    const bar = await tid(page, 'app-header').boundingBox();
    expect(bar && mainBox ? bar.y + bar.height <= mainBox.y + 1 : false).toBe(true);
  });

  test('detail and empty state stay centred', async ({ page }) => {
    await gotoApp(page, { seed: 'lunch-basic', hash: '/recipe/mujaddara' });
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    await expectCentredAndNarrow(page);
    await gotoSeedResults(page, 'empty');
    await expect(tid(page, 'results-empty')).toBeVisible();
    await expectCentredAndNarrow(page);
  });

  test('line length of paragraphs stays readable (under 100 characters per line)', async ({ page }) => {
    await gotoSeedResults(page, 'lunch-basic');
    const maxChars = await page.evaluate(() => {
      let worst = 0;
      document.querySelectorAll('main p').forEach((p) => {
        const w = p.getBoundingClientRect().width;
        const fs = parseFloat(getComputedStyle(p).fontSize);
        worst = Math.max(worst, w / (fs * 0.5));
      });
      return worst;
    });
    expect(maxChars).toBeLessThanOrEqual(100);
  });

  test('a full run works and shows the pinned list', async ({ page }) => {
    const s = scenarios.ui['ui-family-onhand'];
    expect(s).toBeDefined();
    if (!s) return;
    await runWizard(page, s.choices);
    await expect(tid(page, 'results-list')).toBeVisible();
    expect(await resultIds(page)).toEqual(s.expected);
    expect(s.expected).toEqual(expectedRecipeIds(s.choices));
    await page.locator('[data-testid^="recipe-card-"]').first().click();
    await expect(tid(page, 'recipe-detail')).toBeVisible();
    await expectCentredAndNarrow(page);
    await tid(page, 'back-button').click();
    await expect(tid(page, 'results-list')).toBeVisible();
  });
});
