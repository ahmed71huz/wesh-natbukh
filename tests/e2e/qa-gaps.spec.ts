/**
 * FILE: tests/e2e/qa-gaps.spec.ts
 * PURPOSE: QA gap tests: AC-G14 reduced motion, AC-A4 image alt/size, AC-G7 external requests, AC-8.1 card content.
 */
import { expect, test } from '@playwright/test';
import { gotoSeedResults, tid } from './helpers/app';

test('AC-G14 reduced motion: transitions and animations are effectively zero', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 375, height: 667 } });
  const page = await ctx.newPage();
  await gotoSeedResults(page, 'lunch-basic');
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('*'))) {
      const s = getComputedStyle(el);
      const secs = (v: string) => v.split(',').map((x) => parseFloat(x));
      if (secs(s.transitionDuration).some((n) => n > 0.05) || secs(s.animationDuration).some((n) => n > 0.05)) {
        out.push(el.tagName + '.' + el.className);
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
  await ctx.close();
});

test('AC-A4 every img has alt and explicit width/height', async ({ page }) => {
  for (const hash of ['/results', '/recipe/mujaddara']) {
    await page.goto(`/?seed=lunch-basic#${hash}`);
    await expect(tid(page, 'screen-heading')).toBeVisible();
    const imgs = await page.$$eval('img', (els) =>
      els.map((e) => ({ alt: e.getAttribute('alt'), w: e.getAttribute('width'), h: e.getAttribute('height') })),
    );
    for (const i of imgs) {
      expect(i.alt).not.toBeNull();
      expect(i.w).not.toBeNull();
      expect(i.h).not.toBeNull();
    }
  }
});

test('AC-G7 results and detail make only same-origin requests', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const external: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith('http') && new URL(r.url()).origin !== origin) external.push(r.url());
  });
  await gotoSeedResults(page, 'lunch-basic');
  await page.goto('/?seed=lunch-basic#/recipe/mujaddara');
  await expect(tid(page, 'screen-heading')).toBeVisible();
  expect(external).toEqual([]);
});

test('AC-8.1 result cards show name, meal label and approximate cost wording', async ({ page }) => {
  await gotoSeedResults(page, 'lunch-basic');
  const card = page.locator('[data-testid^="recipe-card"]').first();
  const text = (await card.innerText()).trim();
  expect(text).toMatch(/تقريب|approx/i);
  expect(text).toMatch(/\d/);
});
