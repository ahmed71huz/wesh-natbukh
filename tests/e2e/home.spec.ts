/**
 * FILE: tests/e2e/home.spec.ts
 * PURPOSE: The Home button in the header goes to the first page in one press and keeps the choices.
 * USED BY: `npm run test:e2e` (project mobile-375).
 */
import { expect, test } from '@playwright/test';
import { next, startWizard, tid } from './helpers/app';

test('home button: absent on the first page, goes there in one press, keeps choices', async ({ page }) => {
  await startWizard(page, 'ar');
  await tid(page, 'meal-lunch').click();
  await next(page);
  await tid(page, 'adults-plus').click();
  await next(page);

  const home = tid(page, 'home-button');
  await expect(home).toHaveAccessibleName('الرئيسية');
  await home.click();
  await expect(tid(page, 'screen-welcome')).toBeVisible();
  await expect(tid(page, 'home-button')).toHaveCount(0);

  await tid(page, 'start-button').click();
  await next(page);
  await expect(tid(page, 'adults-value')).toHaveText('3');
});
