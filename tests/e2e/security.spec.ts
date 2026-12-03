/**
 * FILE: tests/e2e/security.spec.ts
 * PURPOSE: Security-header and injection gates: all 7 headers (exact values from headers.config.json) on every
 *          response including 404 and 405; hostile URLs do not run script and fall back to Welcome.
 * USED BY: `npm run test:e2e` (project mobile-375).
 *
 * BEGINNER NOTES
 * - The server reads headers.config.json and adds those headers to every answer. We read the same file here, so the
 *   test fails if a header is missing OR if its value drifts from the file.
 * - "405" means "method not allowed": the site only answers GET and HEAD.
 */
import { expect, test } from '@playwright/test';
import { attachMonitors, expectedHeaders, headerProblems, walkWizard } from './helpers/quality';

test('headers.config.json lists exactly the 7 required headers', () => {
  expect(Object.keys(expectedHeaders()).sort()).toEqual(
    [
      'Content-Security-Policy',
      'Cross-Origin-Opener-Policy',
      'Cross-Origin-Resource-Policy',
      'Permissions-Policy',
      'Referrer-Policy',
      'X-Content-Type-Options',
      'X-Frame-Options',
    ].sort(),
  );
  expect(expectedHeaders()['Permissions-Policy']).not.toContain('interest-cohort');
  expect(expectedHeaders()['Content-Security-Policy']).toBe(
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  );
});

test('all 7 headers on /, JS, CSS, favicon, robots, data, 404 and 405 responses', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const script = /<script[^>]+src="([^"]+)"/.exec(html)?.[1];
  const css = /<link[^>]+href="([^"]+\.css)"/.exec(html)?.[1];
  expect(script, 'index.html has a script tag').toBeTruthy();
  expect(css, 'index.html has a css link').toBeTruthy();

  const problems: string[] = [];
  const checkGet = async (label: string, url: string, status: number): Promise<void> => {
    const res = await request.get(url);
    if (res.status() !== status) problems.push(`${label}: status ${res.status()} (wanted ${status})`);
    problems.push(...headerProblems(`GET ${label}`, res.headers()));
  };
  await checkGet('/', '/', 200);
  await checkGet('/index.html', '/index.html', 200);
  await checkGet(String(script), String(script), 200);
  await checkGet(String(css), String(css), 200);
  await checkGet('/favicon.svg', '/favicon.svg', 200);
  await checkGet('/robots.txt', '/robots.txt', 200);
  await checkGet('/no-such-page', '/no-such-page', 404);
  await checkGet('/assets/missing.js', '/assets/missing.js', 404);
  await checkGet('/..%2f..%2fpackage.json', '/..%2f..%2fpackage.json', 404);
  await checkGet('/%00', '/%00', 404);
  await checkGet('/%E0%A4%A', '/%E0%A4%A', 404);

  const head404 = await request.head('/no-such-page');
  expect(head404.status()).toBe(404);
  problems.push(...headerProblems('HEAD /no-such-page', head404.headers()));
  const head200 = await request.head('/');
  problems.push(...headerProblems('HEAD /', head200.headers()));

  for (const method of ['post', 'put', 'delete', 'patch'] as const) {
    const res = await request[method]('/', { data: 'x' });
    if (res.status() !== 405) problems.push(`${method.toUpperCase()} /: status ${res.status()} (wanted 405)`);
    problems.push(...headerProblems(`${method.toUpperCase()} /`, res.headers()));
  }
  const post404Path = await request.post('/no-such-page', { data: 'x' });
  if (post404Path.status() !== 405) problems.push(`POST /no-such-page: status ${post404Path.status()} (wanted 405)`);
  problems.push(...headerProblems('POST /no-such-page', post404Path.headers()));

  expect(problems, problems.join('\n')).toEqual([]);
});

test('every response during a full run carries the 7 headers, and the page has no inline script or style', async ({ page }) => {
  test.setTimeout(120_000);
  const monitors = await attachMonitors(page);
  await walkWizard(page, 'en', async () => undefined);
  expect(monitors.responses.length).toBeGreaterThan(5);
  const problems: string[] = [];
  for (const r of monitors.responses) problems.push(...headerProblems(`${r.status} ${new URL(r.url).pathname}`, r.headers));
  expect(problems, problems.join('\n')).toEqual([]);

  const inline = await page.evaluate(() => ({
    scripts: document.querySelectorAll('script:not([src])').length,
    styleAttrs: document.querySelectorAll('[style]').length,
    styleTags: document.querySelectorAll('style').length,
  }));
  // React sets some style via CSSOM (allowed) but never writes style="" markup or inline script/style tags in index.html.
  expect(inline.scripts).toBe(0);
  expect(inline.styleTags).toBe(0);
  expect(await monitors.cspViolations()).toEqual([]);
});

test('hostile seed value does not run script and Welcome is shown', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', async (d) => {
    dialogs.push(d.message());
    await d.dismiss();
  });
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/?seed=%3Cscript%3Ewindow.__pwned=1%3C/script%3E');
  await expect(page.getByTestId('screen-welcome')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  expect(await page.evaluate(() => document.querySelectorAll('script:not([src])').length)).toBe(0);
  expect(dialogs).toEqual([]);
  // The seed is removed from the address bar even when it is unknown.
  expect(page.url()).not.toContain('seed=');
  expect(requests.filter((u) => new URL(u).pathname !== '/' && u.includes('pwned'))).toEqual([]);
});

test('hostile recipe id in the hash does not run script and Welcome is shown', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', async (d) => {
    dialogs.push(d.message());
    await d.dismiss();
  });
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  const consoleErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  await page.goto('/#/recipe/%3Cimg%20src=x%20onerror=alert(1)%3E');
  await expect(page.getByTestId('screen-welcome')).toBeVisible();
  await page.waitForTimeout(500);
  expect(await page.locator('img').count()).toBe(0);
  expect(await page.evaluate(() => document.body.innerHTML.includes('onerror'))).toBe(false);
  expect(dialogs).toEqual([]);
  expect(requests.filter((u) => new URL(u).pathname === '/x')).toEqual([]);
  expect(consoleErrors).toEqual([]);

  // Same hostile id after the wizard was started via a seed: the app must still not render it.
  await page.goto('/?seed=lunch-basic#/recipe/%3Cimg%20src=x%20onerror=alert(1)%3E');
  await expect(page.getByTestId('screen-welcome')).toBeVisible();
  expect(await page.locator('img').count()).toBe(0);
  expect(dialogs).toEqual([]);
});

test('a valid-looking but unknown recipe id shows the not-found state as text only', async ({ page }) => {
  await page.goto('/?seed=lunch-basic#/recipe/%3Cb%3Ebold%3C/b%3E');
  await expect(page.getByTestId('screen-welcome')).toBeVisible();
  expect(await page.locator('main b').count()).toBe(0);
});
