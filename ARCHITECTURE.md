# Wesh Natbukh: Architecture

Source of truth for builders. Contracts below (types, signatures, test ids, i18n keys, routes, data schemas) may only be changed by the architect. A builder who needs a change reports `CONTRACT ISSUE: <file>, <one-line change>` and stops; the orchestrator applies it and logs a decision.

## 1. Stack and why

| Part | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript (strict) | Owner constraint (React). TypeScript catches data-shape mistakes; the contracts below are typed. |
| Build | Vite (latest major, audited at scaffold) | Owner constraint. Static output in `dist`. |
| Routing | Own tiny history-based router (`src/app/router.ts`, ~80 lines), no library | 9 fixed screens, one history entry per screen. See section 6 for why not React Router. |
| Styling | Plain CSS files with CSS custom properties (design tokens), logical properties only | No Tailwind: a beginner can read plain CSS; logical properties give RTL for free (AC-1.5). |
| Data | Static JSON in `src/data/json/`, read only through `src/data/dataSource.ts` | AC-G9. Loaded with dynamic `import()` so the JSON is a separate chunk. |
| i18n | One JSON dictionary + `t()` helper, no library | AC-1.6. Two languages only. |
| Icons | Native emoji text (the `icon` field holds the emoji string) drawn by ONE `Icon` component, plus our own ORIGINAL inline SVG glyphs (`svg:<name>`) where no suitable emoji exists, plus own inline SVG for UI glyphs | No icon files, no `public/icons`, no CDN, no third-party asset, so no licence or attribution issue and zero network requests. Emoji look differs per OS (see section 9 and risk 12). |
| Unit tests | Vitest (+ jsdom, @testing-library/react for components) | Owner constraint. |
| e2e | Playwright + @axe-core/playwright | Owner constraint. |
| Perf | Lighthouse CLI via `scripts/lighthouse.mjs` | Owner constraint. |
| Preview/e2e server | `scripts/serve.mjs` + `headers.config.json` (copied from the pomodoro project, extended) | Strict CSP and security headers on every response. |
| Dev scripts | `tsx` runs TypeScript scripts (`scripts/validate-data.ts`) | Script shares types and config with the app. |

No backend, no database, no zod (no untrusted network input; the only parsed inputs are the URL hash, validated by hand, and the static JSON validated by `validate-data.ts`).

Deviations from the default web stack (reasons): no Next.js/Prisma/Auth.js/Tailwind/zod because the owner asked for a static React + Vite app with no backend; no `setup:env` script because there are no secrets (see section 8).

Versions: at scaffold run `npm view typescript-eslint peerDependencies` and pin TypeScript to the highest version inside that range (L-42; do not use `--force`). Install the latest majors of vite, vitest, react, then run `npm audit` (dev and prod) and record the chosen versions and any change as a decision in the README "Decisions" section (L-28).

## 2. Folder layout (keep exactly this)

```
meal-finder-kiosk/
  index.html                  static shell: <html lang="ar" dir="rtl">, meta tags, <div id="root">
  package.json  vite.config.ts  playwright.config.ts  eslint.config.js
  tsconfig.json (app: src)    tsconfig.node.json (vite.config, scripts, tests)
  headers.config.json         security headers served by scripts/serve.mjs
  .env.example  .gitignore    .env.example lists PORT and DIST_DIR (names only, no secrets)
  README.md  CREDITS.md  ARCHITECTURE.md  TASKS.md  SPEC.md  BRIEF.md
  public/
    favicon.svg  robots.txt   (no icons/ folder: icons are emoji text or inline SVG components)
  scripts/
    serve.mjs                 static server + headers (preview, e2e, lighthouse)
    validate-data.ts          dev-time data check, also imported by a unit test
    emoji-audit.ts            lists every distinct icon value used by the data (T-16), `npm run icons:audit`
    emoji-allowlist.json      curated list of emoji the data may use (old-OS-safe, T-16)
    check-budget.mjs          bundle size budget check
    lighthouse.mjs            Lighthouse runner (3 pages x 3 runs, median)
    budget.config.json        measured baseline + caps
  src/
    main.tsx                  entry: mounts <App/>
    config/config.ts          ALL constants (CHILD_PORTION, PANTRY_STAPLES, limits, defaults)
    data/
      types.ts                shared TypeScript types + fixed id lists
      dataSource.ts           THE ONLY module that reads the JSON files
      json/ recipes.json  ingredients.json  prices.json  equipment.json  allergens.json
    logic/                    pure functions, no React, no DOM
      cost.ts                 ALL cost arithmetic (heavily commented)
      filter.ts               which recipes match the user's choices
      format.ts               quantity/date formatting helpers
      prices.ts               small helper(s) about the price list
    i18n/
      translations.json       every UI string, both languages, side by side
      i18n.tsx                I18nProvider, useI18n, t(), pick()
    app/
      App.tsx                 providers + screen registry
      AppShell.tsx            header, back button, <main>, error boundary, scroll restore
      router.ts               parseRoute, navigate, goBack, useRoute
      wizardState.ts          WizardState, WizardAction, wizardReducer (pure)
      WizardContext.tsx       WizardProvider, useWizard, useWizardDispatch
      DataContext.tsx         DataProvider, useData
      useResults.ts           hook: filtered + costed recipes from state + data
      seeds.ts                fixed named scenarios for tests/Lighthouse (?seed=<id>)
    components/               shared UI pieces, each with its own .css file
    screens/                  one file (+ .css) per screen
    styles/                   tokens.css, base.css
  tests/
    unit/                     Vitest files (*.test.ts / *.test.tsx)
    fixtures/                 small hand-made recipes/prices with known numbers
    helpers/                  render helpers for component tests
    e2e/                      Playwright specs, helpers, pinned scenario lists
  .tmp/                       disposable per-agent output (ignored by git AND eslint)
```

Rules of the layout: `logic/` never imports React or `components/`. `components/` and `screens/` never import `data/json/*` (only `dataSource` types via `@/data/types`). Only `src/app/AppShell.tsx` renders `<main>` (L-47); screens render `<section>`.

Path alias: `@` = `src` (vite.config, tsconfig, vitest all configured in T-01).

## 3. Beginner-readability rules (apply to every task)

- Every `.ts/.tsx/.css/.mjs` file starts with a header comment:
  ```
  /**
   * FILE: src/logic/cost.ts
   * PURPOSE: <one or two sentences, plain words>
   * USED BY: <who imports this>
   */
  ```
  (CSS uses `/* ... */` with the same three labels.) A guard test enforces it (T-17).
- Comment the why, not the what. Explain any non-obvious line (for example why `Math.round(x * 100) / 100`).
- `src/logic/cost.ts` is the teaching file: top-of-file explanation of the five rules with a worked example (2 adults + 2 children, 200 g rice, 8 SAR/kg = 4.80 SAR), then each function with a "Example:" comment and the AC it satisfies.
- `src/config/config.ts`: one comment line above every constant saying what it means and what happens if the owner changes it.
- No `console.*`, no `any`, no non-null `!`, no clever one-liners. Prefer small named functions.
- README has a "Where do I change X?" table (price, recipe, child portion, staples, budget limits, translation, icon).

## 4. Contracts: types, config, data (T-01 writes the first two verbatim)

### 4.1 `src/config/config.ts`

```ts
export const CHILD_PORTION = 0.5;                       // the ONLY place this number may appear in src/
export const PANTRY_STAPLES = ['salt', 'pepper', 'oil', 'water'] as const; // ingredient ids always "at home"
export const MAX_PEOPLE = 6;          // adults + children
export const MIN_ADULTS = 1;
export const DEFAULT_ADULTS = 2;
export const DEFAULT_CHILDREN = 0;
export const BUDGET_MIN = 20;
export const BUDGET_MAX = 1000;
export const BUDGET_STEP = 5;
export const DEFAULT_BUDGET = 100;
export const DEFAULT_LANG = 'ar' as const;
```

The literal `0.5` must not appear in any `.ts/.tsx` file under `src/` except this one (guard test, T-17). Write `0.5` nowhere else, including quantities in code and opacity values in TS (CSS may use it).

### 4.2 `src/data/types.ts`

```ts
export type Lang = 'ar' | 'en';
export interface LocalizedText { ar: string; en: string }

export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const EQUIPMENT_IDS = ['airFryer', 'oven', 'microwave', 'pot', 'pan'] as const;
export type EquipmentId = (typeof EQUIPMENT_IDS)[number];

export const PRICE_UNITS = ['kg', 'piece', 'litre'] as const;      // units prices are stored in
export type PriceUnit = (typeof PRICE_UNITS)[number];
export const RECIPE_UNITS = ['g', 'kg', 'ml', 'litre', 'piece'] as const; // units recipes may use
export type RecipeUnit = (typeof RECIPE_UNITS)[number];

export const INGREDIENT_CATEGORIES = [
  'vegetables', 'fruit', 'canned', 'bakery', 'meat', 'seafood', 'dairy-eggs', 'grains-bread',
  'legumes', 'nuts-seeds', 'spices-sauces', 'pantry', 'other',
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export type AllergenTagId = string;     // ids come from allergens.json (e.g. 'dairy', 'chicken')

export interface AllergenTag { id: AllergenTagId; name: LocalizedText; icon: string }
export interface Equipment   { id: EquipmentId; name: LocalizedText; icon: string }

export interface RawIngredient {
  id: string;                  // kebab-case, e.g. 'chicken-breast'
  name: LocalizedText;
  unit: PriceUnit;             // the unit its price is quoted in
  icon: string;                // emoji string, or 'svg:<name>' (see 4.4)
  category: IngredientCategory;
  tags: AllergenTagId[];       // allergen/dislike tags this ingredient carries
}
export interface Ingredient extends RawIngredient { isStaple: boolean } // derived from PANTRY_STAPLES in dataSource

export interface RecipeIngredient {
  ingredientId: string;
  quantityPerAdult: number;    // for ONE adult, > 0
  unit: RecipeUnit;            // must be dimension-compatible with the ingredient's unit
}
export interface Recipe {
  id: string;                  // kebab-case
  name: LocalizedText;
  mealTypes: MealType[];       // >= 1
  equipment: EquipmentId[];    // may be empty
  allergens: AllergenTagId[];  // MUST equal the union of the tags of its ingredients
  ingredients: RecipeIngredient[];
  steps: { ar: string[]; en: string[] }; // 3-6 each, same length
  icon: string;
}

export interface PriceEntry {
  ingredientId: string;
  unit: PriceUnit;
  priceSAR: number;            // > 0, per unit
  needs_review: boolean;       // true while it is a sample price
}
export type PriceMap = Readonly<Record<string, PriceEntry>>; // key = ingredientId

export interface AppData {
  recipes: Recipe[];
  ingredients: Ingredient[];
  prices: PriceMap;
  pricesLastUpdated: string;   // 'YYYY-MM-DD'
  equipment: Equipment[];
  allergenTags: AllergenTag[];
}
```

### 4.3 `src/data/dataSource.ts` (the ONLY file allowed to import `./json/*`)

```ts
export function getRecipes(): Promise<Recipe[]>;
export function getIngredients(): Promise<Ingredient[]>;            // isStaple filled from PANTRY_STAPLES
export function getPrices(): Promise<PriceMap>;                     // flattens prices.json "general" entries
export function getPricesLastUpdated(): Promise<string>;            // 'YYYY-MM-DD'
export function getEquipment(): Promise<Equipment[]>;
export function getAllergenTags(): Promise<AllergenTag[]>;
export function loadAllData(): Promise<AppData>;                    // Promise.all of the above, memoised; a failed load is not cached
```

Implementation notes: each JSON file is loaded with `import('./json/x.json')` (separate chunk). The cast from JSON to the types happens only here (`as unknown as`), because `validate-data.ts` guarantees the shape. To add a backend later, only this file changes.

### 4.4 Data files and schemas (`src/data/json/`)

**The `icon` field** (recipes, ingredients, equipment, allergens). The TypeScript type stays `icon: string` (no change to `src/data/types.ts` types; only the trailing comment on `RawIngredient.icon` is stale, fixed by T-16). Value is exactly one of:
- an emoji string, one emoji sequence only, for example `"🍚"`, `"🐔"`, `"🍳"` (may include a variation selector U+FE0F, a skin-tone modifier, a ZWJ sequence, or a flag pair; no spaces, no other text);
- `svg:<name>` where `<name>` is kebab-case and is listed in `SVG_GLYPH_NAMES` (`src/data/glyphNames.ts`, created by T-04, extended by T-16). The initial required names are `air-fryer`, `oven`, `microwave`, `pot`, `pan` (the five equipment icons, so the equipment screen has one consistent look). T-16 may add more names for ingredients with no suitable emoji.
Data stores the value only; it never stores a file name, URL or path.

`ingredients.json`: array of `RawIngredient`. Includes the four staples (`salt`, `pepper`, `oil`, `water`) so the detail view can show their names; they get no price.

`equipment.json`: array of `Equipment`, exactly the 5 ids in `EQUIPMENT_IDS` (order: airFryer, oven, microwave, pot, pan).

`allergens.json`: array of `AllergenTag`. Final list is derived from the data (A-8): at least gluten, dairy, eggs, nuts, peanuts, sesame, fish, shellfish; plus dislikes chicken, beef, lamb, onion; soy if a recipe uses it. Every tag listed must be carried by at least one ingredient.

`recipes.json`: array of `Recipe` (30 to 40 entries).

`prices.json` (structure ready for per-store prices later; there is NO store in v1):
```json
{
  "lastUpdated": "2026-11-23",
  "currency": "SAR",
  "isSample": true,
  "prices": {
    "rice": { "general": { "unit": "kg", "priceSAR": 8, "needs_review": true } }
  }
}
```
`dataSource.getPrices()` reads only the `general` entry of each ingredient. A later store price would be a sibling key next to `general`. No supermarket name may appear anywhere (AC-A3, AC-D5). No price entry for the four staples.

### 4.5 Required recipe ids (tests and Lighthouse depend on them)

The seed data MUST contain recipes with the ids `chicken-kabsa`, `mujaddara` (uses `pot`) and `shakshuka`. Seed scenarios (section 7.3) rely on equipment ids and the allergen tag ids `gluten`, `eggs`, `dairy`, `nuts` existing in `allergens.json`.

### 4.6 Data validation rules (`scripts/validate-data.ts`, T-04; error code in brackets)

`validateData(input: ValidateInput): { errors: string[]; warnings: string[] }`, pure. Every error line starts with its code. Run by `npm run validate:data` (exit code 1 on errors) and by `tests/unit/data.test.ts`.

```ts
export interface ValidateInput {
  recipes: unknown; ingredients: unknown; prices: unknown; equipment: unknown; allergens: unknown;
  svgGlyphNames: readonly string[];              // CLI: SVG_GLYPH_NAMES from src/data/glyphNames.ts (no file check)
  staples: readonly string[];                    // PANTRY_STAPLES
}
export const MIN_RECIPES = 30;  export const MAX_RECIPES = 40;
export const MIN_ADULT_FULL_COST_SAR = 3.5;      // see "why" below
```

| Code | Rule |
|---|---|
| D-COUNT | 30 <= recipes <= 40 (AC-D1) |
| D-ID | ids unique and kebab-case in recipes, ingredients, allergens; equipment ids equal `EQUIPMENT_IDS` (AC-D7) |
| D-NAME | every recipe/ingredient/equipment/allergen has non-empty `ar` and `en`; `ar` contains Arabic script; `en` contains no Arabic script (AC-D2/D3) |
| D-MEAL | each recipe has >= 1 known meal type; each of the 4 meal types has >= 5 recipes (AC-D6) |
| D-EQUIP | equipment ids known; >= 5 recipes with empty equipment (AC-D6) |
| D-INGR | every `ingredientId` exists; no duplicate ingredient inside a recipe; quantity > 0 (AC-D7) |
| D-UNIT | recipe unit compatible with ingredient unit: `g`,`kg` with `kg`; `ml`,`litre` with `litre`; `piece` with `piece` (AC-D7) |
| D-ALLERGEN | tags known; recipe `allergens` equals (as a set) the union of its ingredients' `tags` (AC-6.4); every tag in allergens.json is carried by >= 1 ingredient |
| D-STEPS | `steps.ar` and `steps.en` both 3 to 6 items, same length, non-empty strings (AC-D2, A-9) |
| D-ICON | every `icon` (recipe, ingredient, equipment, allergen) is a non-empty string with no leading/trailing whitespace and is either a single emoji (regex `^(?:\p{Extended_Pictographic}(?:️\|‍\p{Extended_Pictographic}\|[\u{1F3FB}-\u{1F3FF}])*\|\p{Regional_Indicator}{2})$` with the `u` flag, so digits, letters and plain text fail; `\|` is a table escape, write a plain `|` in code) or starts with `svg:` (AC-D2/D3) |
| D-ICON-SVG | every `svg:<name>` icon has a kebab-case name that is in `svgGlyphNames`; an unknown or malformed name is an error (no file or network check exists any more) |
| D-STAPLES | the 4 staples exist in ingredients.json and have NO price entry |
| D-PRICE | every non-staple ingredient used by some recipe has a price entry with `unit` equal to the ingredient unit, `priceSAR` finite and > 0 (AC-C6, AC-D7); no price for unknown ingredient |
| D-ORPHAN | every non-staple ingredient is used by >= 1 recipe (so the ingredient grid has no dead buttons) |
| D-SAMPLE | `lastUpdated` is a real `YYYY-MM-DD` date; `currency` is `SAR`; `isSample` is a boolean; if `isSample` is true then at least one entry has `needs_review: true`, if false then no entry has it (AC-D4; relaxed 2026-11-28, owner decision: mixed checked and sample prices allowed) |
| D-NOSTORE | no supermarket name anywhere in the JSON text (list built at runtime in the script) and no key other than `general` under a price entry (AC-D5/A3) |
| D-REQ | recipe ids `chicken-kabsa`, `mujaddara`, `shakshuka` exist; tags `gluten`, `eggs`, `dairy`, `nuts` exist |
| D-MINCOST | the full non-staple cost of every recipe for ONE adult is >= `MIN_ADULT_FULL_COST_SAR` |
| D-SANITY (warning) | full cost per adult > 60 SAR, or any single quantity outside 1 g to 2 kg per adult, is reported as a warning |

Why D-MINCOST: the seed scenario `empty` (6 adults, budget 20, nothing on hand, no equipment) must always produce zero results (AC-10.2). 6 x 3.5 = 21 > 20 guarantees it from the data alone. If a simple recipe is genuinely cheaper, add a realistic ingredient or raise a quantity; do not lower the constant.

## 5. Contracts: logic

### 5.1 `src/logic/cost.ts` (ALL cost arithmetic; screens contain none)

```ts
import type { PriceMap, PriceUnit, Recipe, RecipeUnit } from '@/data/types';

export const COST_EPSILON = 1e-9;       // tolerance for float noise in "<= budget"
export const UNITS_PER_BASE = 1000;     // 1 kg = 1000 g, 1 litre = 1000 ml (the ONLY conversion factor)

/** adults + children * childPortion. Defaults to CHILD_PORTION from config (param exists so tests can try 0.6). */
export function getPortionMultiplier(adults: number, children: number, childPortion?: number): number;

/** Converts a recipe quantity to the price unit. 200,'g','kg' -> 0.2. Throws Error on a dimension mismatch (e.g. 'g' to 'litre'). */
export function convertQuantity(quantity: number, from: RecipeUnit, to: PriceUnit): number;

/** true if the id is in the staples list. Defaults to PANTRY_STAPLES from config. */
export function isStaple(ingredientId: string, staples?: readonly string[]): boolean;

export type LineStatus = 'staple' | 'have' | 'buy';
export interface CostLine {
  ingredientId: string;
  status: LineStatus;
  quantity: number | null;        // required quantity for the household in `unit`; null for staples
  unit: PriceUnit | null;         // null for staples
  unitPriceSAR: number | null;    // null for staples
  costSAR: number;                // UNROUNDED quantity x unitPrice; 0 for staples. For 'have' lines it is what it WOULD cost (used only for fullCostSAR)
}
export interface CostContext {
  adults: number;
  children: number;
  onHand: ReadonlySet<string>;    // ingredient ids the user has
  prices: PriceMap;
  staples?: readonly string[];    // default PANTRY_STAPLES
  childPortion?: number;          // default CHILD_PORTION
}
export interface RecipeCost {
  recipeId: string;
  multiplier: number;
  lines: CostLine[];              // same order as recipe.ingredients
  missingCostSAR: number;         // sum of costSAR where status === 'buy' (UNROUNDED)
  fullCostSAR: number;            // sum of costSAR of 'have' and 'buy' lines
}
/** Throws Error('Missing price for <id>') if a non-staple ingredient has no price (data test makes this impossible). */
export function calculateRecipeCost(recipe: Recipe, ctx: CostContext): RecipeCost;

/** missingCost <= budget (+ COST_EPSILON). Equal passes (AC-7.5). */
export function isWithinBudget(missingCostSAR: number, budget: number): boolean;

export function roundSar(value: number): number;     // nearest whole SAR (cards)  : 4.8 -> 5
export function roundRowSar(value: number): number;  // 2 decimals (detail rows)   : 4.8000001 -> 4.8
```

Rule: a staple is NEVER priced, never needs an entry in `prices`, and never touches the cost, even if the recipe lists it (AC-C4). Rounding happens only in `roundSar`/`roundRowSar`, only for display (AC-C5). `roundRowSar` uses `Math.round((v + Number.EPSILON) * 100) / 100`.

### 5.2 `src/logic/filter.ts`

```ts
import type { AllergenTagId, EquipmentId, Lang, MealType, PriceMap, Recipe } from '@/data/types';
import type { RecipeCost } from './cost';

export interface Filters {
  mealTypes: readonly MealType[];
  adults: number;
  children: number;
  onHand: readonly string[];
  equipment: readonly EquipmentId[];
  excludedTags: readonly AllergenTagId[];
  budget: number;
}
export interface ResultItem { recipe: Recipe; cost: RecipeCost }

/** Meal type, equipment and allergen rules only (no cost). Meal: at least one shared type. Equipment: EVERY required item selected (empty requirement always passes). Allergen: reject if recipe.allergens contains ANY excluded tag, no matter what is on hand. */
export function passesNonCostFilters(recipe: Recipe, f: Filters): boolean;

/** All filters + budget (missing cost <= budget), sorted by missing cost ascending then localized name (localeCompare with lang). */
export function findMatchingRecipes(recipes: readonly Recipe[], prices: PriceMap, f: Filters, lang: Lang): ResultItem[];
```

### 5.3 `src/logic/format.ts`

```ts
import type { Lang, PriceUnit } from '@/data/types';
/** Quantity for display. Western digits. kg < 1 shows grams ('600 g'); litre < 1 shows ml; piece rounds to nearest 0.5 -> '2' or '1.5'. Returns the number text and the i18n key of the unit. */
export function formatQuantity(quantity: number, unit: PriceUnit): { text: string; unitKey: 'unit.kg' | 'unit.g' | 'unit.litre' | 'unit.ml' | 'unit.piece' };
/** ISO 'YYYY-MM-DD' to a readable date, Gregorian, Western digits, UTC (no day shift). ar -> Intl 'ar-SA-u-nu-latn-ca-gregory', en -> 'en-GB'. */
export function formatDate(isoDate: string, lang: Lang): string;
```

### 5.4 `src/logic/prices.ts`

```ts
export function hasUnreviewedPrices(prices: PriceMap): boolean;   // true if any entry has needs_review === true
```

## 6. Routing (history-based, no library) and app state

Why no React Router: nine fixed routes, no params beyond one id, no nested layouts. A library adds ~15 KB gz and concepts a beginner does not need. The router below is the standard History API (pushState + popstate), so the phone back button works.

Routes use the URL hash so a static server needs no fallback rules (A-16): the document path never changes.

| Hash | `Route.name` | Screen | In-app back target |
|---|---|---|---|
| `#/` (or empty) | `welcome` | WelcomeScreen | none (no back button) |
| `#/meal` | `meal` | MealScreen | welcome |
| `#/people` | `people` | PeopleScreen | meal |
| `#/ingredients` | `ingredients` | IngredientsScreen | people |
| `#/equipment` | `equipment` | EquipmentScreen | ingredients |
| `#/allergies` | `allergies` | AllergiesScreen | equipment |
| `#/budget` | `budget` | BudgetScreen | allergies |
| `#/results` | `results` | ResultsScreen (list or empty state) | budget |
| `#/recipe/<id>` | `recipe` | RecipeDetailScreen | results |

```ts
// src/app/router.ts
export type Route =
  | { name: 'welcome' } | { name: 'meal' } | { name: 'people' } | { name: 'ingredients' }
  | { name: 'equipment' } | { name: 'allergies' } | { name: 'budget' } | { name: 'results' }
  | { name: 'recipe'; id: string };
export function parseRoute(hash: string): Route;        // anything unknown/invalid -> welcome. recipe id must match /^[a-z0-9-]{1,60}$/
export function routeToHash(route: Route): string;      // '#/meal', '#/recipe/mujaddara'
export function parentRoute(route: Route): Route | null;// table above; welcome -> null
export function navigate(route: Route, opts?: { replace?: boolean }): void; // history.pushState/replaceState({ idx }, '', hash) then notifies subscribers
export function goBack(): void;          // if history.state.idx > 0 -> history.back(); else navigate(parentRoute, { replace: true }). Never leaves the site.
export function useRoute(): Route;       // useSyncExternalStore on popstate + navigate()
export function hasNavigated(): boolean; // false until the first navigate()/popstate (used to skip focusing the heading on first load)
export function Link(props: { to: Route; className?: string; children: ReactNode; testId?: string }): JSX.Element; // <a href onClick=navigate>, middle-click/ctrl-click keep default
```

Rules:
- Never use in-page `#id` anchors (a skip link would change the hash and the router would show Welcome). There is no skip link; the single `<main>` landmark and focus-on-heading are the bypass mechanism.
- Route guard in AppShell: any route other than `welcome` while `wizard.started === false` is replaced by `welcome` (AC-11.5: reload mid-wizard falls back to Welcome, never blank). An unknown recipe id shows the "recipe not found" state inside RecipeDetailScreen with a button to results.
- Scroll: AppShell stores `window.scrollY` for the results route when leaving it for a recipe, and restores it with `useLayoutEffect` when returning (AC-11.4). Other forward navigations scroll to top; other back navigations scroll to top.
- Focus: on every route change after the first, `ScreenLayout` focuses its `<h1>` (`tabIndex={-1}`, `preventScroll: true`) (AC-G4).
- Back button in the header: `goBack()`. Welcome has no back button (the header slot keeps its width so nothing shifts).

### 6.1 Wizard state (in memory only; React reducer)

```ts
// src/app/wizardState.ts
export interface WizardState {
  lang: Lang;                    // default DEFAULT_LANG ('ar')
  started: boolean;              // false until Start is pressed (or a seed is applied)
  mealTypes: MealType[];
  adults: number;                // default DEFAULT_ADULTS (2)
  children: number;              // default DEFAULT_CHILDREN (0)
  onHand: string[];              // ingredient ids
  equipment: EquipmentId[];
  excludedTags: AllergenTagId[];
  budget: number;                // default DEFAULT_BUDGET (100)
}
export type WizardAction =
  | { type: 'setLang'; lang: Lang }
  | { type: 'start' }
  | { type: 'toggleMeal'; meal: MealType }
  | { type: 'setAdults'; value: number }
  | { type: 'setChildren'; value: number }
  | { type: 'toggleIngredient'; id: string }
  | { type: 'toggleEquipment'; id: EquipmentId }
  | { type: 'toggleAllergen'; tag: AllergenTagId }
  | { type: 'setBudget'; value: number }
  | { type: 'applySeed'; state: Partial<WizardState> };   // sets started: true
export const initialWizardState: WizardState;
export function wizardReducer(state: WizardState, action: WizardAction): WizardState; // pure
```

Reducer rules (unit-tested, T-06): `setAdults` clamps to `[MIN_ADULTS, MAX_PEOPLE - children]`; `setChildren` clamps to `[0, MAX_PEOPLE - adults]`; `setBudget` clamps to `[BUDGET_MIN, BUDGET_MAX]` and snaps to the step grid (`BUDGET_MIN + round((v - BUDGET_MIN) / BUDGET_STEP) * BUDGET_STEP`); NaN is ignored; toggles add/remove with no duplicates; unknown extra keys in a seed are ignored; the reducer never touches `lang` or `started` except `setLang`/`start`/`applySeed`.

```ts
// src/app/WizardContext.tsx
export function WizardProvider(props: { children: ReactNode; initial?: Partial<WizardState> }): JSX.Element;
export function useWizard(): WizardState;
export function useWizardDispatch(): Dispatch<WizardAction>;   // stable identity
```
State and dispatch live in two separate contexts so dispatch consumers do not re-render.

```ts
// src/app/DataContext.tsx   (T-08)
export type DataState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AppData; ingredientById: ReadonlyMap<string, Ingredient> };
export function DataProvider(props: { children: ReactNode; value?: DataState }): JSX.Element; // `value` is for tests
export function useData(): DataState;
```
`DataProvider` calls `loadAllData()` in an effect after first paint (so Welcome's LCP is not delayed) and exposes the result. A failed load shows a localized error with a Reload button (never a blank page).

```ts
// src/app/useResults.ts   (T-12)
export function useResults(): { status: 'loading' | 'error' } | { status: 'ready'; items: ResultItem[]; anyUnreviewedPrices: boolean; pricesLastUpdated: string };
```

### 6.2 i18n

```ts
// src/i18n/i18n.tsx
export function I18nProvider(props: { lang: Lang; children: ReactNode }): JSX.Element;
export function useI18n(): {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string; // replaces {name} placeholders
  pick: (text: LocalizedText) => string;                                       // text[lang]
};
export type TranslationKey = keyof typeof translations;   // typed from translations.json
```
`translations.json` shape (one file, both languages side by side so a missing language is visible at a glance):
```json
{ "welcome.start": { "ar": "ابدأ", "en": "Start" } }
```
Unit test (AC-1.6): every key has non-empty `ar` and `en`; placeholders `{x}` are the same set in both; every `t('...')` key literal used in `src/**/*.tsx` exists (scan test with >0 matches and a negative self-test, L-16); no tatweel (U+0640) in any Arabic value (L-29).

Language is applied by AppShell: `document.documentElement.lang`, `.dir`, and `document.title = t('app.title')`. `index.html` already ships `lang="ar" dir="rtl"` so the first paint is correct (AC-1.1). Western digits everywhere (A-15). Latin runs or numbers inside Arabic text go through `<Num>` / `<Money>` (a `<bdi>`), never inline (L-38, L-48).

Storage: NONE. Language is not persisted (A-12 default); a reload returns to Welcome in Arabic. This keeps AC-G8 trivially true.

### 6.3 i18n key catalogue (T-05 creates ALL of these in both languages; English text shown)

A screen builder needing another key reports a CONTRACT ISSUE. No tatweel; Arabic wording is simple and friendly.

| Key | English |
|---|---|
| app.brand | وش نطبخ؟ (ar) / Wesh Natbukh (en), rendered in `<bdi>` |
| app.title | وش نطبخ؟ (ar) / Wesh Natbukh: what can we cook? (en) |
| nav.back | Back |
| nav.next | Next |
| nav.step | Step {current} of {total} |
| lang.choose | Choose your language |
| lang.button.ar | العربية (identical in both languages) |
| lang.button.en | English (identical in both languages) |
| welcome.title | Welcome |
| welcome.subtitle | Find a meal you can cook and afford, using what you already have. |
| welcome.start | Start |
| meal.title | When do you want to eat? |
| meal.subtitle | Choose one or more. |
| meal.breakfast / meal.lunch / meal.dinner / meal.snack | Breakfast / Lunch / Dinner / Snack |
| meal.required | Choose at least one meal type to continue. |
| people.title | Who is eating? |
| people.adults / people.children | Adults / Children |
| people.adults_minus / people.adults_plus | Remove an adult / Add an adult |
| people.children_minus / people.children_plus | Remove a child / Add a child |
| people.total | Total people: {count} |
| people.max_reached | Maximum {max} people in total. |
| people.min_adults | At least {min} adult is needed. |
| people.note | A child counts as a smaller portion. |
| ingredients.title | What do you already have? |
| ingredients.subtitle | Tap everything you have at home. Salt, pepper, oil and water are assumed. |
| ingredients.selected | {count} selected |
| category.vegetables / fruit / canned / bakery / meat / seafood / dairy-eggs / grains-bread / legumes / nuts-seeds / spices-sauces / pantry / other | Vegetables / Fruit / Meat and chicken / Fish and seafood / Dairy and eggs / Grains and bread / Legumes / Nuts and seeds / Spices and sauces / Pantry / Other |
| equipment.title | What equipment do you have? |
| equipment.subtitle | Recipes that need other equipment are hidden. |
| allergies.title | Any allergies or dislikes? |
| allergies.subtitle | Recipes with these are removed. |
| notice.allergy | Always check the product label if you have an allergy. |
| budget.title | What is your budget? |
| budget.subtitle | We compare it with the cost of what you still need to buy. |
| budget.slider | Budget in SAR |
| budget.minus / budget.plus | Decrease budget / Increase budget |
| budget.range | From {min} to {max} |
| currency.sar | SAR / ر.س |
| unit.kg / unit.g / unit.litre / unit.ml / unit.piece | kg / g / L / ml / pcs (Arabic: كجم / جم / لتر / مل / حبة) |
| results.title | Meals for you |
| results.count | Results: {count} |
| results.approx_cost | Approximate cost of the missing amount (not the pack price) |
| results.have_everything | You have everything |
| results.prices_updated | Prices last updated: {date} |
| results.sample_notice | Sample prices, not final. |
| results.empty_title | No meals match your choices |
| results.empty_text | Try a bigger budget, more equipment or fewer exclusions. |
| results.change_choices | Change budget or choices |
| results.loading | Loading meals... |
| detail.have | You already have |
| detail.buy | You need to buy |
| detail.at_home | At home |
| detail.total | Approximate total for the missing amount (not pack prices) |
| detail.nothing_to_buy | You have everything for this meal. |
| detail.nothing_have | Nothing from your list yet. |
| detail.people | Adults: {adults}, Children: {children} |
| detail.meal_types | Meal |
| detail.equipment | Equipment |
| detail.equipment_none | No equipment needed |
| detail.steps | Steps |
| detail.not_found | This recipe was not found. |
| detail.back_to_results | Back to results |
| common.loading | Loading... |
| error.generic | Something went wrong. Please reload the page. |
| error.data | The meals could not be loaded. |
| error.reload | Reload |

Meal-type, equipment, allergen, ingredient and recipe names come from the data JSON (`pick(name)`), not from translations.json (except meal types, which use `meal.*`).

## 7. DOM, ids and test ids (the e2e contract; frozen)

General: `<div id="root">`; the only `<main id="main" data-testid="main">` is in AppShell; `<h1 id="screen-heading" data-testid="screen-heading" tabindex="-1">` on every screen (rendered by `ScreenLayout`); header `<header data-testid="app-header">`; back button `data-testid="back-button"` with accessible name `nav.back` (absent on Welcome, header slot stays reserved); header step text `data-testid="step-indicator"`; each screen root `<section data-testid="screen-<name>">` where name is the `Route.name`; bottom bar Next button `data-testid="next-button"` and its reserved-height hint line `data-testid="next-hint"` (`role="status"`, always in the DOM). Toggle buttons are `<button type="button" aria-pressed="true|false">`. Icons are decorative `<span class="icon" aria-hidden="true">` boxes (emoji text or an inline `<svg>`); there are no icon `<img>` elements and the label is the accessible name. Every `data-testid` below is exact.

| Screen | Test ids |
|---|---|
| welcome | `lang-ar`, `lang-en` (buttons, `lang="ar"`/`lang="en"` attribute, `aria-pressed`), `start-button` |
| meal | `meal-breakfast`, `meal-lunch`, `meal-dinner`, `meal-snack` |
| people | `adults-minus`, `adults-plus`, `adults-value`, `children-minus`, `children-plus`, `children-value`, `people-total`, `people-limit-hint` (reserved line, `aria-live="polite"`) |
| ingredients | `ingredient-<id>`, `ingredient-group-<category>`, `ingredients-selected-count` |
| equipment | `equipment-<id>` (airFryer, oven, microwave, pot, pan) |
| allergies | `allergy-<tagId>`, `allergy-notice` |
| budget | `budget-slider` (`input type=range`, `min=20 max=1000 step=5`, accessible name `budget.slider`), `budget-minus`, `budget-plus`, `budget-value` |
| results | `results-list`, `results-count`, `recipe-card-<recipeId>` (an `<a>`), `card-name`, `card-meals`, `card-cost` (carries `data-cost="<unrounded number>"`), `card-have-everything`, `prices-updated`, `sample-prices-notice`, `allergy-notice`, `results-empty` (empty state wrapper), `change-choices-button` |
| recipe | `recipe-detail`, `have-list`, `buy-list`, `have-item-<ingredientId>`, `buy-item-<ingredientId>` (each buy item has `buy-cost` with `data-cost`), `buy-total` (with `data-cost`), `people-used`, `meals-used`, `equipment-used`, `steps-list`, `allergy-notice`, `recipe-not-found`, `back-to-results-button` |
| app-wide | `data-error` (+ `reload-button`), `app-error` (error boundary fallback) |

Selected state is shown by more than colour: constant 2px border (only its colour changes), tint, and a check badge (an inline SVG whose slot is always reserved; only visibility changes). Font weight never changes with selection (L-62).

### 7.1 Shared components (T-07), exact props

```ts
// src/components/Icon.tsx        THE ONLY component that renders a data `icon` value (owner T-07)
//   `name` is the raw `icon` field value (emoji string or 'svg:<name>'). `eager` is accepted for compatibility and ignored.
//   Output, always the same box: <span class="icon" aria-hidden="true" data-icon-kind="emoji|svg|missing" style={{ '--icon-size': `${size}px` }}>
//   - emoji: the text node `name` inside the span (no <img>, no URL, no network request)
//   - 'svg:<name>': the inline component GLYPHS[<name>] (aria-hidden, focusable="false", viewBox 0 0 48 48, uses currentColor)
//   - 'svg:<unknown>' or empty value: renders the SAME empty box (kind "missing"), never throws
//   CSS (Icon.css, owned by T-07): `.icon { display: inline-flex; align-items: center; justify-content: center; flex: none;
//   inline-size: var(--icon-size); block-size: var(--icon-size); font-size: calc(var(--icon-size) * 0.8); line-height: 1;
//   overflow: hidden; font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif; user-select: none }`
//   The fixed box plus constant line-height means different emoji fonts cannot change the layout (no shift).
export function Icon(props: { name: string; size?: number /* default 40 */; eager?: boolean }): JSX.Element;
// src/components/glyphs.tsx      export const GLYPHS: Readonly<Record<string, (props: { size: number }) => JSX.Element>>;
//   keys are the names WITHOUT the 'svg:' prefix. T-07 creates it as an empty registry (`{}`); T-16 takes it over and draws the glyphs.
//   Invariant tested by T-16: Object.keys(GLYPHS) equals SVG_GLYPH_NAMES (as sets).
// src/components/UiIcons.tsx     own inline SVGs, aria-hidden: BackIcon (drawn for LTR, mirrored in RTL by CSS class icon-flip-rtl), PlusIcon, MinusIcon, CheckIcon
// src/components/ChoiceButton.tsx   React.memo. testId is the full data-testid.
// (iconName keeps its name; its value is the data `icon` field, passed straight to <Icon name=...>)
export interface ChoiceButtonProps { id: string; label: string; iconName: string; selected: boolean; onToggle: (id: string) => void; testId: string }
// src/components/ChoiceGrid.tsx
export function ChoiceGrid(props: { columns?: 2 | 3 | 4; labelledBy?: string; children: ReactNode }): JSX.Element;
// src/components/Stepper.tsx   ids: `${id}-minus`, `${id}-plus`, `${id}-value`
export interface StepperProps { id: 'adults' | 'children'; label: string; value: number; onDecrease: () => void; onIncrease: () => void; decreaseDisabled: boolean; increaseDisabled: boolean; decreaseLabel: string; increaseLabel: string }
// src/components/AllergyNotice.tsx   no props, data-testid="allergy-notice", role="note", text t('notice.allergy')
// src/components/Money.tsx           { value: number; precision?: 'whole' | 'row' }  -> <span><bdi>{rounded}</bdi> {t('currency.sar')}</span>; imports roundSar/roundRowSar from logic/cost
// src/components/Num.tsx             { value: number | string } -> <bdi>{value}</bdi>
// src/components/ScreenLayout.tsx
export interface ScreenLayoutProps {
  testId: string;                       // 'screen-meal'
  title: string;                        // goes in the <h1>
  subtitle?: string;
  children: ReactNode;
  next?: { label: string; onClick: () => void; disabled?: boolean; hint?: string }; // bottom bar; hint is shown in next-hint
}
export function ScreenLayout(props: ScreenLayoutProps): JSX.Element;   // <section>, h1 focus handling, sticky bottom bar
// src/components/useFocusHeading.ts  focuses #screen-heading unless !hasNavigated()
// src/components/LoadingBlock.tsx    { minHeightRem?: number } reserved-height placeholder (role="status", text common.loading)
// src/components/ErrorBoundary.tsx   class component; shows t('error.generic') + Reload button (data-testid="app-error"); never prints error details
```

### 7.2 Display rules a builder must follow

- Card cost line: `Money value={missingCostSAR} precision="whole"` preceded by the text `results.approx_cost`; if `missingCostSAR` is 0 (within `COST_EPSILON`), show `results.have_everything` in `card-have-everything` and also `0 SAR`.
- Detail rows: `buy-item` shows name, `formatQuantity` result with unit label, and `Money precision="row"`. `buy-total` also uses `precision="row"` and is computed from `missingCostSAR` (unrounded sum), so it equals the sum of the rows within 0.01 per row; the test checks within 1 SAR (AC-9.2).
- `have-list` contains `have` lines (name + quantity) and `staple` lines (name + `detail.at_home` badge, no price).
- Budget slider value text: `Money value={budget} precision="whole"`.
- Date: `formatDate(pricesLastUpdated, lang)` inside `<bdi>` via `Num`.

### 7.3 Seeds (`src/app/seeds.ts`, T-08): fixed scenarios for e2e and Lighthouse

`?seed=<id>` is read ONCE at startup (`new URLSearchParams(location.search).get('seed')`), looked up in a hard-coded table (unknown id ignored), applied with `applySeed`, then removed from the URL with `history.replaceState` (a reload therefore falls back to Welcome). A seed contains only choices from the fixed vocabularies (no free text, no recipe or ingredient ids), so it cannot inject anything. The route is taken from the hash as usual (for example `/?seed=lunch-basic#/results`).

```ts
export const SEEDS: Readonly<Record<string, Partial<WizardState>>>;
export function readSeedFromLocation(): Partial<WizardState> | null;   // reads + strips ?seed
```

| Seed id | State |
|---|---|
| `lunch-basic` | meals [lunch], adults 2, children 0, onHand [], equipment [pot, pan], excluded [], budget 100, lang ar |
| `light-meals` | meals [breakfast, snack], adults 1, children 0, onHand [], equipment [], excluded [gluten, eggs], budget 50 |
| `family-allergy` | meals [breakfast, lunch, dinner, snack], adults 2, children 2, onHand [], equipment [airFryer, oven, microwave, pot, pan], excluded [dairy, nuts], budget 300 |
| `empty` | meals [breakfast, lunch, dinner, snack], adults 6, children 0, onHand [], equipment [], excluded [], budget 20 (always zero results, see D-MINCOST) |

e2e expected recipe-id lists for these seeds are computed by an INDEPENDENT naive implementation in `tests/e2e/helpers/expected.ts` (reads the JSON, no import from `src/logic`) and pinned as literals in `tests/e2e/fixtures/scenarios.json` after review (T-18).

## 8. Security design, env vars, errors

There is no server code, no accounts, no forms that submit anywhere. Not applicable (as decided in PROJECT_STATE): Turnstile, honeypot, rate limiting, lockout, CSRF, session cookies, auth library. Everything below still applies.

- Headers (served by `scripts/serve.mjs` from `headers.config.json`, content below): CSP restricts everything to `self` and `connect-src 'none'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`; plus nosniff, no-referrer, COOP, CORP, X-Frame-Options, Permissions-Policy WITHOUT `interest-cohort` (L-64). HSTS is a deploy-time header and is out of scope (no deploy).
- CSP-compatibility rules for builders: no inline `<script>` or `<style>` in `index.html`; no `style="..."` attributes in markup (React's `style` prop is allowed because it uses the CSSOM, but prefer classes; the slider fill uses `style={{ '--pct': ... }}`); Vite `assetsInlineLimit: 0` (no `data:` URIs); `build.cssCodeSplit: false` (one CSS file); no `eval`, `new Function`, `dangerouslySetInnerHTML`; no `<a target="_blank">` or any external link; no `console.*`.
- Input handling: the only external inputs are `location.hash` (validated by `parseRoute`, recipe id regex) and `?seed` (table lookup). Rendering is by React text nodes only.
- No storage: no `localStorage`, `sessionStorage`, cookies or IndexedDB are used at all (A-12 default).
- Dependencies: `npm audit` (dev and prod) must show no high/critical at scaffold; `npm audit --omit=dev` at the end (AC-G5). Runtime deps are only `react` and `react-dom`.
- Error handling: `ErrorBoundary` + `data-error` state show a localized friendly message and a Reload button; never a stack trace, error text or file path. Unknown route -> Welcome. There is no API, so no response error shape applies.

Env vars (names only; no secrets exist):

| Name | Scope | Decision |
|---|---|---|
| `PORT` | `serve.mjs`, Playwright, Lighthouse, Vite dev | Optional build/test-time. Defaults 4173 (serve) / 5173 (dev). Invalid value: fail with a message naming `PORT`. |
| `DIST_DIR` | `vite build`, `serve.mjs`, Playwright, Lighthouse, budget | Optional. Default `dist`. Must resolve inside the project folder (else fail naming `DIST_DIR`). |
| (none required for the app) | | The app reads no environment at runtime. `npm install` then `npm run dev` is all a user does; no `setup:env` script (nothing to generate). |

`headers.config.json` (T-01 writes exactly this):
```json
{
  "headers": {
    "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Frame-Options": "DENY"
  }
}
```
`serve.mjs` = the pomodoro script plus MIME types for `.json` (application/json), `.svg`, `.ico`, `.webmanifest` not needed; keep GET/HEAD only, path traversal guard, `Cache-Control: no-cache`, `PORT`/`DIST_DIR` from env, `startServer({ port, distDir })` export. `npm run preview` runs it. The Vite dev server (`npm run dev`) has no CSP (React refresh needs inline code); CSP is verified only on the built app through `serve.mjs`.

## 9. UI design, icons, assets (icon approach decided after a design-flaw: `@twemoji/svg` is not CC-BY-4.0 and no third-party icon asset is used)

Design direction (ui-ux-pro-max applied: accessibility and touch first, then layout, typography, colour): a calm, warm, food-friendly look; large rounded cards, one primary colour, big text, almost no decoration. Phone first at 375px; centred column on desktop.

Tokens (`src/styles/tokens.css`, CSS custom properties; contrast checked against the page background):

| Token | Value | Use |
|---|---|---|
| `--color-bg` | #FFF8F0 | page |
| `--color-surface` | #FFFFFF | cards, header |
| `--color-text` | #1F2933 | body text (about 14:1) |
| `--color-text-muted` | #52606D | secondary text (about 6:1) |
| `--color-primary` | #0F766E | buttons, selected border (white text on it 5.5:1) |
| `--color-primary-strong` | #115E59 | pressed/hover |
| `--color-selected-bg` | #E3F3F0 | selected tint |
| `--color-accent-text` | #92400E | cost figures (on white about 7:1) |
| `--color-danger-text` | #B42318 | notices that block |
| `--color-notice-bg` | #FEF3C7 | allergy notice background (text uses `--color-text`) |
| `--color-border` | #CBD2D9 | borders and dividers ONLY, never text (L-5) |
| `--color-focus` | #1D4ED8 | focus ring: `outline: 3px solid`, offset 2px, always visible |
| `--space-1..8` | 4, 8, 12, 16, 20, 24, 32, 48 px (as rem) | spacing |
| `--radius-md` / `--radius-lg` | 12px / 16px | |
| `--tap-min` | 48px | minimum height/width of every control (>= 44) |
| `--container-max` | 36rem | centred content column (A-11) |
| `--header-h` | 56px | fixed header height |

Typography: system fonts only, no web fonts, no preload, no CLS from font swap (L-4, L-27): `font-family: system-ui, -apple-system, "Segoe UI", Tahoma, "Noto Naskh Arabic", "Noto Sans Arabic", Arial, sans-serif`. Emoji use the user's own system emoji font (stack in the `Icon` contract, section 7.1); that is a system font, not a bundled asset. Base 1.0625rem, line-height 1.5 (1.7 for `html[lang="ar"]`). Headings 1.5rem / 1.25rem. No tatweel, no text under 14px.

Motion: only `transform`/`opacity`, 150 ms; a `@media (prefers-reduced-motion: reduce)` block in `base.css` sets all animation and transition durations to 0.01ms and `scroll-behavior: auto` (AC-G14).

RTL: logical properties only (`margin-inline`, `padding-block`, `inset-inline-start`, `text-align: start`, `border-inline-*`). Mirrored glyph (back arrow) via `[dir="rtl"] .icon-flip-rtl { transform: scaleX(-1) }`. Guard test scans CSS for physical properties (`margin-left/right`, `padding-left/right`, `left:`/`right:`, `text-align: left/right`, `float`, `border-left/right`); a line may opt out with a `/* rtl-ok: reason */` comment.

Layout shift budget (L-55, L-62): 0 raw layout shift on every click, tap, stepper press, slider move, route change and data load, at 375px, all data states. Therefore: fixed-height header (`--header-h`) with a reserved back-button slot; selectable buttons keep constant border width, font weight and `min-block-size`; labels clamp to 2 lines with `min-block-size: 2lh` so 1-line and 2-line labels give the same cell height; the check badge slot is always reserved; the Next hint line and the people-limit hint line have reserved height; images carry explicit `width`/`height`; the results area has `min-block-size` while loading. Exception, documented: switching language re-lays out all text and is excluded from the zero-shift gate.

Icons and assets (AC-A1..A4):
- Food, equipment and allergen icons: NATIVE EMOJI text stored in the `icon` field of the JSON (section 4.4), for example `"🍚"`, rendered by the single `Icon` component (section 7.1): decorative (`aria-hidden`), fixed square box, constant `line-height: 1`, so no layout shift whatever the emoji font. Where no suitable emoji exists (air fryer, oven, microwave, pot, pan, and any ingredient the audit finds), an ORIGINAL inline SVG glyph drawn by the T-16 builder is referenced from the same field as `svg:<name>` (for example `svg:air-fryer`). No third-party source is used for glyph shapes (no tracing, no copying from icon sets).
- There are no icon files: no `public/icons`, no `<img>` for icons, no CDN, no icon font, no third-party asset. Therefore no licence attribution is required and no visible credit is needed in the app. `CREDITS.md` states that no third-party assets are bundled, that emoji are drawn by the user's operating-system emoji font (not bundled), that the SVG glyphs, UI glyphs and favicon are own work (CC0), that fonts are system fonts only, and that no supermarket names or logos are used.
- Emoji rule for data authors: use only emoji from `scripts/emoji-allowlist.json` (Unicode Emoji 12.0 or older, so common older phones and kiosks render them; T-16 curates the list). Avoid newer emoji (for example beans, flatbread, falafel, which render as an empty box on old systems) and use `svg:` or a close older emoji instead. Labels always carry the meaning; the icon is decoration.
- Emoji look differs per OS (Apple, Google, Microsoft, Samsung designs differ). This is accepted and documented; it is why the box size is fixed and why no meaning depends on the exact picture.
- UI glyphs (back arrow, plus, minus, check) and `public/favicon.svg` are our own drawings, listed in CREDITS.md as "own work, CC0".
- No photos in v1 (A-18). No supermarket names or logos anywhere (guard test).
- Nothing about icons needs a network request: guarded by a unit test (no `<img>`/`src`/`href` in `Icon` output, T-07) and by the e2e privacy test (no request for any icon or `.svg` file other than `favicon.svg`, T-19).

## 10. Performance and budgets

- Single CSS file (no render-blocking chain, L-18). No webfonts. Screens are bundled together (no per-screen lazy chunks: each step would add a request and a flash). Only the data JSON is split out and loaded after first paint.
- `ChoiceButton` is `React.memo` with a stable `onToggle(id)` so toggling one of about 70 ingredients does not re-render the rest; `Set` lookups for `onHand`/selected (js-set-map-lookups); results computed in `useMemo` keyed on the state fields; derive values during render, no effects for derived state; dispatch context separate from state context.
- Budget (measured over a baseline, L-1): `scripts/budget.config.json` stores `baselineJsGzBytes` (an empty React+ReactDOM build measured by T-01) and caps: app-added JS (entry chunk gz minus baseline) <= 30 KB; data chunks gz total <= 45 KB; CSS gz <= 12 KB (`iconMaxBytes` stays in the config file but is unused now: there are no icon files; the glyphs are part of the JS). `npm run budget` reads `dist` (or `DIST_DIR`) and exits 1 on a breach.
- Lighthouse (AC-G2 method restated): mobile preset, default simulated throttling, production build, median of 3 runs per page and per category, Arabic. Pages: `/` (Welcome), `/?seed=lunch-basic#/results`, `/?seed=lunch-basic#/recipe/mujaddara`. The production build is served by `scripts/serve.mjs` (the preview server), not by `vite preview`, so the audited response carries the real CSP and headers; the files served are the same `vite build` output. Gate: every category >= 90 on every page (AC-G2). Aim for >= 93 (L-33 headroom). Known cause to document, not fix by weakening CSP (L-65): the Lighthouse `robots-txt` audit fetches robots.txt from page context and `connect-src 'none'` blocks it, so SEO may land near 91-92 although `public/robots.txt` is valid. No `noindex` is added (nothing is deployed), so the `is-crawlable` audit passes. Run the official script twice; never pass by re-rolling or loosening the method.

## 11. Verify-round environment separation (L-20, L-58, L-66)

Builders in parallel waves do NOT run `vite build`, e2e or any server, and do NOT edit TASKS.md (the orchestrator tracks status in PROJECT_STATE.md). The orchestrator runs lint + typecheck + unit tests + build after each wave, then e2e before the reviewer (L-17, L-26, L-43).

Parallel verify agents each use their own port and build directory, all under `.tmp/` (git-ignored and ESLint-ignored):

| Agent | PORT range | DIST_DIR |
|---|---|---|
| qa | 4200-4249 | `.tmp/dist-qa` |
| reviewer | 4250-4299 | `.tmp/dist-reviewer` |
| security | 4300-4349 | `.tmp/dist-security` |
| pentest | 4350-4399 | `.tmp/dist-pentest` |
| orchestrator gate | 4173 (default) | `dist` |

```
DIST_DIR=.tmp/dist-qa npm run build
PORT=4200 DIST_DIR=.tmp/dist-qa npm run test:e2e        # Playwright starts serve.mjs itself on PORT, reuseExistingServer: false
PORT=4201 DIST_DIR=.tmp/dist-qa npm run lighthouse       # output .tmp/lighthouse-4201/
```
Playwright `outputDir` and report go to `.tmp/pw-<PORT>/`; Lighthouse and Chrome profiles to `.tmp/lighthouse-<PORT>/`. Vite `cacheDir` is `.tmp/vite-cache-<basename of DIST_DIR>`. Servers are stopped by PID after the run; temp folders are deleted afterwards. Chrome profile cleanup is best-effort with retries and never fails the run (L-34).

## 12. Test strategy and AC mapping

Unit (Vitest, `tests/unit`, fixtures in `tests/fixtures` with known numbers): cost (AC-3.5/3.6, 7.4, 7.5, 9.4, 9.5, C1 to C5), filter (AC-2.4, 5.2, 5.3, 6.2 to 6.3 for each tag alone and in combination, 8.3), wizard reducer (AC-3.1 to 3.3, 7.2), router parse/back, i18n parity (AC-1.6), real data (AC-D1 to D7, C6, 6.4 via `validateData`), guards (AC-3.6 grep, G9, G10, G11, G5 scans, A3, RTL CSS), format helpers. Every guard/scan test asserts it found more than 0 targets and has a negative self-test with a bad sample built at runtime (L-16, L-25).

e2e (Playwright, two projects: `mobile-375` viewport 375x667 with NO touch emulation so layout-shift entries are not hidden by `hadRecentInput`, and `desktop-1280` 1280x800 for `desktop.spec.ts`): full runs in both languages, state kept across back/forward through all steps, system back (`page.goBack()`), reload falls back to Welcome, filter scenarios with pinned lists, empty state, AC-1.x, axe on every screen in both languages, 375px overflow and 44px tap targets on every screen/state, raw layout-shift sum 0 for toggles/steppers/slider/route changes, no third-party requests, no storage, no console errors or CSP violations, exactly one `<main>` per screen, focus lands on h1.

Results traceability (`QA_TRACE.md`, AC to test) is produced by the orchestrator at the end of build (L-48).

## 13. Lessons applied (from webdev-lessons.md)

L-1 budget over a measured baseline; L-2/L-8/L-9/L-14/L-15/L-22/L-45/L-49/L-57/L-59/L-61 are server/auth lessons and do not apply (no server); L-4/L-27 system fonts, no preload; L-5 border token never used for text; L-7/L-28 `npm audit` and version choice at scaffold; L-11 and L-44 not needed (no server-only, scripts run with tsx and exit non-zero on failure); L-12 project lives outside OneDrive; L-13 disjoint file ownership and both outputs present; L-16/L-25 guard tests prove they can fail, bad samples built at runtime; L-17/L-43 typecheck includes tests/scripts, full lint+typecheck+build after every wave, builders do not build; L-18 single CSS file, no prefetch; L-19 tap targets are the button itself (>= 48px), no tiny inputs inside labels; L-20/L-58 per-agent PORT and DIST_DIR; L-26 e2e before reviewer; L-29 no tatweel; L-30 test ids are a frozen contract, a DOM refactor greps the tests; L-31 no scroll containers (page scroll only), no `ol/li role`; L-33 aim 3 points over the gate; L-34 best-effort Chrome profile cleanup; L-37 no spawn-based unit tests (validator is a pure function); L-38/L-48 `<Num>`/`<Money>` bdi isolation, one shared component; L-41 ACs asserted against the rendered DOM; L-42 TypeScript pinned to typescript-eslint's range; L-46 plain CSS, no layered/unlayered conflicts; L-47 one `<main>`; L-53 one-line wiring pre-registered (i18n key catalogue, route table, seeds, test ids) and the CONTRACT ISSUE protocol; L-55/L-62 CLS rules and raw layout-shift measurement; L-56 no fail-open reveal animations; L-64 no interest-cohort; L-65 gate vs target decision written in section 10; L-66 builders do not edit TASKS.md; L-67 orchestrator uses the UTC+3 date command.

## 14. CONTRACT risks (for the orchestrator and owner)

1. SPEC names `.js` files (`dataSource.js`, `config.js`, `cost.js`); this design uses `.ts` (owner prefers TypeScript). Grep and lint ACs apply to the `.ts` paths: `src/data/dataSource.ts`, `src/config/config.ts`, `src/logic/cost.ts`.
2. SPEC says "`vite preview`" for Lighthouse; this design audits the same `vite build` output through `scripts/serve.mjs` so the real CSP is in force. Same files, different static server.
3. Test-only `?seed=<id>` startup parameter (section 7.3) is a small addition not in the brief. Without it Lighthouse cannot load Results or Detail by URL because state is memory-only and a reload goes to Welcome (AC-11.5). It is a fixed table of choices, stripped from the URL after use. Owner may veto; then Lighthouse could measure only Welcome and e2e would click through every time.
4. Hash routing (`#/meal`) instead of path routing: SPEC A-16 allows "hash routing". Back button works through pushState entries.
5. (Removed: the Twemoji/CC-BY attribution risk no longer exists, no third-party icon asset is bundled.)
6. `connect-src 'none'` vs Lighthouse `robots-txt` audit: SEO may sit at 91-92 (gate 90). Documented, CSP not weakened.
7. No `localStorage` `lang` key (A-12 default): reload returns to Arabic Welcome.
8. No `setup:env` script and no `.env.local` (nothing to configure); README steps are `npm install` then `npm run dev`.
9. D-MINCOST (3.5 SAR per adult minimum full cost) is a data constraint invented to make the empty state deterministic; data authors may need to enrich very cheap recipes.
10. Ingredient grid shows about 60-80 buttons grouped by `category` (a data field added to the Ingredient entity for usability); this is organisation, not a new feature.
11. (Removed: T-16 no longer needs npm or GitHub; the SVG glyphs are drawn in the repo.)
12. Emoji look differs per OS and is rendered in the user's system emoji font. Risks: (a) a different picture or colour per device (accepted, labels carry the meaning); (b) very old systems may show an empty box for newer emoji (mitigated by the Emoji 12.0 allowlist in `scripts/emoji-allowlist.json`); (c) glyph metrics differ, which could shift layout (mitigated by the fixed-size `.icon` box, `line-height: 1`, `overflow: hidden`, and the layout-shift gate in T-19); (d) screenshots and Lighthouse runs on a machine without an emoji font show boxes (the e2e machine must have one; Playwright Chromium on Windows has Segoe UI Emoji). Test that no icon needs a network request: T-07 unit test and T-19 privacy test (section 9).

## Send by WhatsApp (added 2026-12-05)

- `src/logic/share.ts`: pure `mergeMissing`, `buildShareText`, `whatsappUrl`. `src/components/ShareBar.tsx`: the sticky bar on the results screen. `WizardState.picked` holds the ticked recipe ids.
- Guard 6 (no outside addresses) has one exception: the exact `wa.me` base address, only in `src/logic/share.ts`. It is a link the user opens, not a request, so the CSP is unchanged.

## Choose a specific meal (added 2026-12-05)

- Routes `#/dishes` (`screens/DishesScreen.tsx`, `logic/search.ts`) and `#/dish/<id>` (`RecipeDetailScreen` in direct mode: nothing on hand, `components/DishExtras.tsx` for people and allergens, `ShareBar`).
- Exclusions on this path: `excludedIn` (`logic/filter.ts`) finds the excluded tags of a meal; the list and the meal page warn about them (key `dishes.excluded`), and `ShareBar` adds a "Contains" line under each meal.

- Header Home button (added 2026-12-05): on every screen except Welcome, at the inline end; goes to `#/` and keeps the wizard choices in memory.
