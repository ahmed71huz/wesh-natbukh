/**
 * FILE: tests/e2e/share.spec.ts
 * PURPOSE: Ticking meals on the results screen builds a WhatsApp link with those meals, in both languages.
 * USED BY: `npm run test:e2e` (project mobile-375).
 */
import { expect, test } from '@playwright/test';
import { gotoSeedResults, resultIds, tid } from './helpers/app';
import { recipes } from './helpers/expected';

const nameOf = (id: string, lang: 'ar' | 'en'): string => recipes.find((r) => r.id === id)?.name[lang] ?? id;

test('share button is off until a meal is ticked, then links to WhatsApp with the ticked meals', async ({ page }) => {
  await gotoSeedResults(page, 'lunch-basic');
  const button = tid(page, 'share-button');
  await expect(button).toBeDisabled();

  const [first, second, third] = await resultIds(page);
  if (!first || !second || !third) throw new Error('need three results');

  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await tid(page, `pick-${first}`).check();
  await tid(page, `pick-${second}`).check();

  const href = await button.getAttribute('href');
  const url = new URL(href ?? '');
  expect(url.origin + url.pathname).toBe('https://wa.me/');
  const text = url.searchParams.get('text') ?? '';
  expect(text).toContain(`1. ${nameOf(first, 'ar')}`);
  expect(text).toContain(`2. ${nameOf(second, 'ar')}`);
  expect(text).not.toContain(nameOf(third, 'ar'));
  expect(text).not.toContain('seed=');
  await expect(button).toHaveAttribute('rel', 'noopener noreferrer');
  // Building the link sends nothing anywhere.
  expect(requests).toEqual([]);

  // The ticks stay after opening a recipe and coming back.
  await tid(page, `recipe-card-${first}`).click();
  await expect(tid(page, 'recipe-detail')).toBeVisible();
  await tid(page, 'back-button').click();
  await expect(tid(page, `pick-${first}`)).toBeChecked();

  await tid(page, `pick-${first}`).uncheck();
  await tid(page, `pick-${second}`).uncheck();
  await expect(button).toBeDisabled();
});
