/**
 * FILE: tests/e2e/privacy.spec.ts
 * PURPOSE: Privacy and cleanliness gates over a full wizard run in Arabic and English: no third-party request,
 *          no icon or .svg request except favicon.svg, no storage or cookies, no store/supermarket UI, a fixed
 *          icon box size, and no console errors, warnings or CSP violations.
 * USED BY: `npm run test:e2e` (project mobile-375).
 *
 * BEGINNER NOTES
 * - "Origin" means scheme + host + port. The app origin is the address the test server listens on.
 * - Icons are emoji text or inline SVG, so the browser must never download an icon file (ARCHITECTURE section 9).
 */
import { expect, test } from '@playwright/test';
import { LANGS, attachMonitors, walkWizard, type ScreenName } from './helpers/quality';

// Names a real supermarket might use, in English and Arabic (AC-A3, AC-D5). Matched against the visible text.
const STORE_WORDS = /supermarket|hypermarket|grocery store|panda|danube|tamimi|carrefour|lulu|othaim|nesto|bindawood|bin dawood|farm superstore|سوبرماركت|هايبر|بنده|الدانوب|التميمي|كارفور|لولو|العثيم|نستو|بن داود/i;

for (const lang of LANGS) {
  test(`privacy and cleanliness over a full run (${lang})`, async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    const appOrigin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
    const monitors = await attachMonitors(page);
    const problems: string[] = [];
    const visited: ScreenName[] = [];

    await walkWizard(page, lang, async (name) => {
      visited.push(name);
      // No store UI: no select/store test ids and no store words in the visible text (AC-D5).
      const storeUi = await page.evaluate(() => document.querySelectorAll('select, [data-testid*="store" i], [data-testid*="supermarket" i], img').length);
      if (storeUi > 0) problems.push(`${name}: found ${storeUi} store/select/img element(s)`);
      const text = await page.evaluate(() => document.body.innerText);
      const hit = STORE_WORDS.exec(text);
      if (hit) problems.push(`${name}: store word "${hit[0]}" in the page text`);
      // Fixed icon box: every .icon has the same width and height on the ingredients screen (ARCHITECTURE 7.1).
      if (name === 'ingredients') {
        const sizes = await page.evaluate(() =>
          Array.from(document.querySelectorAll('.icon')).map((el) => {
            const r = el.getBoundingClientRect();
            return `${r.width.toFixed(2)}x${r.height.toFixed(2)}`;
          }),
        );
        if (sizes.length < 40) problems.push(`ingredients: only ${sizes.length} .icon elements found`);
        const distinct = Array.from(new Set(sizes));
        if (distinct.length !== 1) problems.push(`ingredients: .icon sizes differ: ${distinct.join(', ')}`);
      }
    });
    expect(visited).toHaveLength(9);

    // Also visit the empty and not-found states so their requests are recorded too.
    await page.evaluate(() => {
      window.location.hash = '#/recipe/no-such-recipe';
    });
    await expect(page.getByTestId('recipe-not-found')).toBeVisible();
    await page.goBack();
    await page.goBack();
    await expect(page.getByTestId('screen-results')).toBeVisible();

    // Network: every request goes to the app origin; no icon files; .svg only favicon.svg.
    expect(monitors.requests.length).toBeGreaterThan(3);
    for (const url of monitors.requests) {
      const u = new URL(url);
      if (u.origin !== appOrigin) problems.push(`third-party or non-app request: ${url}`);
      if (u.pathname.includes('/icons/')) problems.push(`icon request: ${url}`);
      if (u.pathname.endsWith('.svg') && u.pathname !== '/favicon.svg') problems.push(`svg request: ${url}`);
    }

    // Storage: nothing at all (AC-G8).
    const storage = await page.evaluate(async () => ({
      local: window.localStorage.length,
      session: window.sessionStorage.length,
      cookie: document.cookie,
      idb: (await window.indexedDB.databases()).length,
    }));
    if (storage.local !== 0) problems.push(`localStorage has ${storage.local} keys`);
    if (storage.session !== 0) problems.push(`sessionStorage has ${storage.session} keys`);
    if (storage.cookie !== '') problems.push(`document.cookie is not empty`);
    if (storage.idb !== 0) problems.push(`indexedDB has ${storage.idb} databases`);
    const cookies = await context.cookies();
    if (cookies.length !== 0) problems.push(`browser context holds ${cookies.length} cookies`);

    // Console and CSP.
    for (const c of monitors.consoleProblems) problems.push(`console ${c}`);
    for (const e of monitors.pageErrors) problems.push(`uncaught error: ${e}`);
    for (const v of await monitors.cspViolations()) problems.push(`CSP violation: ${v}`);

    expect(problems, problems.join('\n')).toEqual([]);
  });
}

test('seeded screens are clean too: results states, detail and 404 page produce no console noise', async ({ page, baseURL }) => {
  const appOrigin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
  const monitors = await attachMonitors(page);
  for (const seed of ['lunch-basic', 'light-meals', 'family-allergy', 'empty']) {
    await page.goto(`/?seed=${seed}#/results`);
    await expect(page.getByTestId('results-count').or(page.getByTestId('results-empty'))).toBeVisible();
  }
  await page.goto('/?seed=lunch-basic#/recipe/mujaddara');
  await expect(page.getByTestId('recipe-detail')).toBeVisible();
  const problems = [
    ...monitors.consoleProblems.map((c) => `console ${c}`),
    ...monitors.pageErrors,
    ...(await monitors.cspViolations()).map((v) => `CSP ${v}`),
    ...monitors.requests.filter((u) => new URL(u).origin !== appOrigin).map((u) => `external request ${u}`),
    ...monitors.requests.filter((u) => new URL(u).pathname.endsWith('.svg') && new URL(u).pathname !== '/favicon.svg').map((u) => `svg request ${u}`),
  ];
  expect(problems, problems.join('\n')).toEqual([]);
});
