# وش نطبخ؟ (Wesh Natbukh)

A small phone-first website (Arabic by default, English too) that helps budget-conscious people decide what to cook. You pick the meal type, how many people, what you already have, your kitchen equipment, allergies and a budget. The app shows recipes you can make and what you still need to buy, with approximate prices. It is a static React + Vite site: no backend, no database, no accounts. All data lives in JSON files inside the project.

**Live demo:** https://wesh-natbukh.vercel.app/

Already know what you want? Search all meals by name, set how many people, and see what to buy.

Tick one or more meals on the results screen and send them by WhatsApp with one combined shopping list.

<img src="docs/screenshot.png" alt="Results screen on a phone: recipes with the cost of the missing ingredients" width="300">

## Run it

```
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173/). The home page is the Welcome screen (Arabic by default; there is an English switch).

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Type-checks, then builds the site into `dist/` |
| `npm run preview` | Serves the built site with the real security headers (`scripts/serve.mjs`) |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright); starts its own server |
| `npm run validate:data` | Checks the recipe, ingredient and price JSON files |
| `npm run lighthouse` | Lighthouse audit of the built site (3 pages, median of 3 runs, gate 90). Build first |
| `npm run budget` | Checks the size of the built files against the budget. Build first |
| `npm run icons:audit` | Checks that every emoji used is on the allowed list |
| `npm run lint` / `npm run typecheck` | Code style and type checks |
| `npm run check` | lint, typecheck, test and build in sequence |

## Folder map

```
index.html               the page shell (<html lang="ar" dir="rtl">)
headers.config.json      security headers sent by scripts/serve.mjs
public/                  files copied as-is (favicon, robots.txt, icons/)
scripts/                 serve.mjs (static server), data validation, icons, budget, lighthouse
src/main.tsx             entry point
src/config/config.ts     all tunable numbers (child portion, staples, limits, defaults)
src/data/                types.ts, dataSource.ts (the only code that reads json/), json/ data files
src/logic/               pure functions: cost, filter, format (no React)
src/i18n/                translations.json and the t() helper
src/app/                 router, wizard state, app shell
src/components/          shared UI pieces
src/screens/             one file per screen
src/styles/              tokens.css and base.css
tests/                   unit/ (Vitest), e2e/ (Playwright), fixtures/, helpers/
.tmp/                    disposable output (ignored by git and eslint)
```

## Where do I change X?

| I want to change... | Edit this |
|---|---|
| a price | `src/data/json/prices.json` (then run `npm run validate:data`) |
| a recipe | `src/data/json/recipes.json` (then run `npm run validate:data`) |
| how much a child eats | `CHILD_PORTION` in `src/config/config.ts` |
| the always-at-home staples (salt, pepper, oil, water) | `PANTRY_STAPLES` in `src/config/config.ts` |
| budget limits, step or default; people limits | `BUDGET_MIN`, `BUDGET_MAX`, `BUDGET_STEP`, `DEFAULT_BUDGET`, `MAX_PEOPLE` in `src/config/config.ts` |
| a word or sentence shown to the user | `src/i18n/translations.json` (both languages) |
| a recipe's ingredients or an allergen tag | `src/data/json/recipes.json` (tags come from `src/data/json/allergens.json`) |
| an icon | the `icon` field in the data files in `src/data/json/`: an emoji text, or `svg:<name>` for our own SVG glyph. There are no icon files and no credit is needed. `npm run icons:audit` checks the emoji |

## Verification

The full list of checks, the exact commands, how to read the results and the known documented decisions are in [VERIFY.md](VERIFY.md).

## Verify round: PORT and DIST_DIR

Two optional environment variables exist, and only for build and test time (the app itself reads no environment, and there are no secrets):

- `PORT`: port for `npm run dev` (default 5173), `npm run preview` and Playwright (default 4173). An invalid value stops with a message naming `PORT`.
- `DIST_DIR`: build output folder (default `dist`), must be inside the project. An invalid value stops with a message naming `DIST_DIR`.

Parallel verify agents each use their own values, for example:

```
DIST_DIR=.tmp/dist-qa npm run build
PORT=4200 DIST_DIR=.tmp/dist-qa npm run test:e2e
```

## Owner to-do list (before real use)

1. Replace the SAMPLE prices in `src/data/json/prices.json` with real prices. For each price you checked, set its `needs_review` to `false`. When all prices are real, set the top-level `isSample` to `false` and update `lastUpdated`. Then run `npm run validate:data`.
2. Review every recipe in `src/data/json/recipes.json`: ingredients, quantities, steps, meal type and equipment.
3. Review the allergen tags of every recipe (gluten, eggs, dairy, nuts). A wrong tag can show a dangerous recipe to a person with an allergy.
4. Keep the allergy notice ("Always check the product label if you have an allergy.") visible. Do not remove it.
5. Do not add store names or logos anywhere (data, text or images).

## Honest limits

- Some prices are still SAMPLE prices (`needs_review: true`). The app says so on the results screen while any remain.
- Emoji icons look different on each device and operating system (the user's own emoji font draws them). Labels carry the meaning, not the picture.
- There are no stores yet: prices are one general price per ingredient, not per shop.
- Pressing the WhatsApp button opens WhatsApp with the message ready: the text goes to WhatsApp at that moment (inside the link), and it reaches a contact only when you pick one and press send. The budget is checked for each meal on its own, so several ticked meals together can cost more than the budget.
- Choices are kept in memory only. Reloading the page returns to the Welcome screen.

## Decisions

- No `setup:env` script and no `.env.local`: the app has no secrets and reads no environment, so `npm install` then `npm run dev` is all that is needed. `.env.example` only documents `PORT` and `DIST_DIR`.
- Versions chosen at scaffold (2026-11-23):
  - TypeScript `~6.0.3`: `typescript-eslint` 8.73.0 supports `typescript >=4.8.4 <6.1.0`, so 6.0.3 is the highest allowed (TypeScript 7 is outside that range). No `--force` used.
  - ESLint `^9.39.5` (not 10): `eslint-plugin-jsx-a11y` 6.10.2 only lists ESLint up to 9 as a peer dependency. Using 9 avoids `--force`. (npm prints a "no longer supported" notice for 9.x; revisit when jsx-a11y supports ESLint 10.)
  - react / react-dom 19.3.1, vite 8.3.8, vitest 5.1.1, @vitejs/plugin-react 6.3.0, jsdom 31.0.1, @playwright/test 1.65.1, @axe-core/playwright 4.14.0, lighthouse 13.6.0.
- `npm audit` (dev and production) reported 0 vulnerabilities at scaffold.
- Icons are emoji text or `svg:` glyphs set in the `icon` field of the data files. No icon package, no icon files, no `public/icons`, and no licence credit is needed.
- The size budget baseline in `scripts/budget.config.json` (`baselineJsGzBytes`) is the gzip size of an empty React + ReactDOM build (67550 bytes, measured 2026-11-23 with Vite 8.3.8). Measure it again if React or Vite change (see VERIFY.md).
