/**
 * FILE: tests/e2e/a11y.spec.ts
 * PURPOSE: Accessibility gates: axe finds 0 critical and 0 serious problems on every screen and state in both
 *          languages and both colour schemes; keyboard focus is visible; every control has an accessible name;
 *          focus lands on the h1 after each navigation; there is exactly one <main> per screen.
 * USED BY: `npm run test:e2e` (project mobile-375).
 *
 * BEGINNER NOTES
 * - axe is a library that scans the page for accessibility problems (contrast, missing names, bad roles).
 * - The app has no dark theme, but we still run both colour schemes, so a future dark theme is covered at once.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LANGS, SEED_IDS, WIZARD_SCREENS, openScreen, waitForScreen, walkWizard, type Lang, type ScreenName } from './helpers/quality';

const SCHEMES = ['light', 'dark'] as const;

interface State {
  label: string;
  open: (page: Page, lang: Lang) => Promise<void>;
}

/** Every screen and state we audit. */
function buildStates(): State[] {
  const states: State[] = [];
  for (const s of WIZARD_SCREENS) {
    states.push({
      label: `${s.name} (family-allergy)`,
      open: (page, lang) => openScreen(page, { seed: 'family-allergy', lang, hash: s.hash, screen: s.name }),
    });
  }
  for (const seed of SEED_IDS) {
    states.push({
      label: `results (${seed})`,
      open: (page, lang) => openScreen(page, { seed, lang, hash: '#/results', screen: 'results' }),
    });
  }
  states.push({
    label: 'recipe detail mujaddara',
    open: (page, lang) => openScreen(page, { seed: 'lunch-basic', lang, hash: '#/recipe/mujaddara', screen: 'recipe' }),
  });
  states.push({
    label: 'recipe detail chicken-kabsa (family)',
    open: (page, lang) => openScreen(page, { seed: 'family-allergy', lang, hash: '#/recipe/chicken-kabsa', screen: 'recipe' }),
  });
  states.push({
    label: 'recipe not found',
    open: (page, lang) => openScreen(page, { seed: 'lunch-basic', lang, hash: '#/recipe/no-such-recipe', screen: 'recipe' }),
  });
  states.push({
    label: 'ingredients with selections',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/ingredients', screen: 'ingredients' });
      const buttons = page.locator('button[data-testid^="ingredient-"]');
      for (let i = 0; i < 6; i++) await buttons.nth(i * 3).click();
    },
  });
  states.push({
    label: 'people at the maximum',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'family-allergy', lang, hash: '#/people', screen: 'people' });
      await page.getByTestId('adults-plus').click();
      await page.getByTestId('adults-plus').click();
    },
  });
  states.push({
    label: 'budget at the minimum',
    open: async (page, lang) => {
      await openScreen(page, { seed: 'empty', lang, hash: '#/budget', screen: 'budget' });
      await expect(page.getByTestId('budget-minus')).toBeDisabled();
    },
  });
  states.push({
    label: 'data load error',
    open: async (page, lang) => {
      // Block the recipe data chunk. The app must show its friendly error, not a blank page.
      await page.route('**/assets/recipes-*.js', (route) => route.abort());
      await page.goto('/?seed=lunch-basic#/');
      await waitForScreen(page, 'welcome');
      await page.getByTestId('lang-menu').click();
      await page.getByTestId('lang-' + lang).click();
      await page.evaluate(() => {
        window.location.hash = '#/results';
      });
      await expect(page.getByTestId('data-error')).toBeVisible();
    },
  });
  return states;
}

async function seriousProblems(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return results.violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')} (${v.nodes.length} nodes)`);
}

test.describe('axe: 0 critical and 0 serious on every screen', () => {
  test.setTimeout(240_000);
  for (const lang of LANGS) {
    for (const scheme of SCHEMES) {
      test(`${lang} / ${scheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        const failures: string[] = [];
        let audited = 0;
        for (const state of buildStates()) {
          // A fresh page state per audit: the route handler for the error state must not leak into the next one.
          await page.unrouteAll();
          await state.open(page, lang);
          const problems = await seriousProblems(page);
          audited++;
          for (const p of problems) failures.push(`[${state.label}] ${p}`);
        }
        expect(audited).toBeGreaterThanOrEqual(16);
        expect(failures, failures.join('\n')).toEqual([]);
      });
    }
  }
});

test.describe('structure, names and focus', () => {
  test.setTimeout(120_000);
  for (const lang of LANGS) {
    test(`${lang}: one main and one h1 per screen, every control named, focus on h1 after each navigation`, async ({ page }) => {
      const problems: string[] = [];
      const seen: ScreenName[] = [];
      await walkWizard(page, lang, async (name, step) => {
        seen.push(name);
        if ((await page.locator('main').count()) !== 1) problems.push(`${name}: not exactly one <main>`);
        if ((await page.getByRole('main').count()) !== 1) problems.push(`${name}: not exactly one role=main`);
        if ((await page.locator('h1').count()) !== 1) problems.push(`${name}: not exactly one <h1>`);
        // Step 0 is the first page load: focus is allowed to stay on the page start there.
        if (step > 0) {
          const focused = await page.evaluate(() => document.activeElement?.id ?? '');
          if (focused !== 'screen-heading') {
            // Give React one more moment (effects run after paint), then judge.
            await page.waitForTimeout(150);
            const again = await page.evaluate(() => document.activeElement?.id ?? '');
            if (again !== 'screen-heading') problems.push(`${name}: focus is on "${again}", not screen-heading`);
          }
        }
        // Every button, link and slider has a non-empty accessible name.
        const controls = page.locator('main button, main a, main input, header button');
        const count = await controls.count();
        for (let i = 0; i < count; i++) {
          const el = controls.nth(i);
          const name2 = await el.evaluate((node) => {
            const label = node.getAttribute('aria-label');
            const labelledBy = node.getAttribute('aria-labelledby');
            if (label && label.trim()) return label.trim();
            if (labelledBy) {
              const text = labelledBy
                .split(/\s+/)
                .map((id) => document.getElementById(id)?.textContent ?? '')
                .join(' ')
                .trim();
              if (text) return text;
            }
            const clone = node.cloneNode(true) as HTMLElement;
            clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
            return (clone.textContent ?? '').trim();
          });
          if (!name2) problems.push(`${name}: control #${i} has no accessible name`);
        }
      });
      expect(seen).toHaveLength(9);
      expect(problems, problems.join('\n')).toEqual([]);
    });

    test(`${lang}: icon-only buttons have the right accessible names`, async ({ page }) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/people', screen: 'people' });
      for (const id of ['adults-minus', 'adults-plus', 'children-minus', 'children-plus', 'back-button']) {
        await expect(page.getByTestId(id), id).toHaveAccessibleName(/\S/);
      }
      await page.evaluate(() => {
        window.location.hash = '#/budget';
      });
      await waitForScreen(page, 'budget');
      for (const id of ['budget-minus', 'budget-plus', 'budget-slider']) {
        await expect(page.getByTestId(id), id).toHaveAccessibleName(/\S/);
      }
    });

    test(`${lang}: focus moves to the heading after Back, browser back and a recipe card`, async ({ page }) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/results', screen: 'results' });
      await page.locator('[data-testid^="recipe-card-"]').first().click();
      await waitForScreen(page, 'recipe');
      await expect(page.getByTestId('screen-heading')).toBeFocused();
      await page.getByTestId('back-button').click();
      await waitForScreen(page, 'results');
      await expect(page.getByTestId('screen-heading')).toBeFocused();
      await page.locator('[data-testid^="recipe-card-"]').first().click();
      await waitForScreen(page, 'recipe');
      await page.goBack();
      await waitForScreen(page, 'results');
      await expect(page.getByTestId('screen-heading')).toBeFocused();
    });

    test(`${lang}: keyboard focus on a toggle is clearly visible`, async ({ page }) => {
      await openScreen(page, { seed: 'lunch-basic', lang, hash: '#/meal', screen: 'meal' });
      let found = false;
      for (let i = 0; i < 8 && !found; i++) {
        await page.keyboard.press('Tab');
        found = await page.evaluate(() => (document.activeElement?.getAttribute('data-testid') ?? '').startsWith('meal-'));
      }
      expect(found, 'Tab reached a meal toggle').toBe(true);
      const outline = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const s = window.getComputedStyle(el);
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), color: s.outlineColor, matches: el.matches(':focus-visible') };
      });
      expect(outline.matches).toBe(true);
      expect(outline.style).not.toBe('none');
      expect(outline.width).toBeGreaterThanOrEqual(2);
      // The ring colour must not be transparent.
      expect(outline.color).not.toMatch(/rgba\(\s*0,\s*0,\s*0,\s*0\)/);
    });

    test(`${lang}: keyboard focus is visible on stepper, slider and Next button`, async ({ page }) => {
      for (const [screen, hash, prefix] of [
        ['people', '#/people', 'adults-'],
        ['budget', '#/budget', 'budget-'],
      ] as const) {
        await openScreen(page, { seed: 'lunch-basic', lang, hash, screen });
        let reached = false;
        for (let i = 0; i < 8 && !reached; i++) {
          await page.keyboard.press('Tab');
          reached = await page.evaluate((p) => (document.activeElement?.getAttribute('data-testid') ?? '').startsWith(p), prefix);
        }
        expect(reached, `Tab reached ${prefix}`).toBe(true);
        const width = await page.evaluate(() => parseFloat(window.getComputedStyle(document.activeElement as Element).outlineWidth));
        expect(width, `${prefix} outline width`).toBeGreaterThanOrEqual(2);
      }
    });
  }
});
