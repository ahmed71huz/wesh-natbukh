# Wesh Natbukh (وش نطبخ؟) — Spec

## Summary
Wesh Natbukh is a phone-first, bilingual (Arabic default RTL / English) static website for budget-conscious people in Saudi Arabia. The user picks meal types, household size, ingredients and equipment on hand, allergies/dislikes and a budget (20-1000 SAR). The site lists matching recipes with the approximate cost of the MISSING ingredients only, and a recipe detail view split into "You already have" and "You need to buy". Version 1 is local-only: static JSON data, no backend, no login, no stores, no deploy.

## Users & roles
- Visitor (the only role): walks the wizard, views results and recipe details, switches language. No account, nothing saved beyond the current session.
- Owner (offline, not an in-app role): edits the JSON files and config by hand (supplies real prices later).

## Terms and fixed rules
- CHILD_PORTION = 0.5, ONE named constant in `src/config/` (single file, e.g. `config.js`).
- PANTRY_STAPLES = salt, pepper, cooking oil, water (a list in the same config file). Always treated as "you already have".
- Required quantity = recipe quantity (stored per ONE adult) x (adults + children x CHILD_PORTION).
- Item cost = required quantity x unit price (proportional, not whole pack). Unit = kg, piece or litre.
- Budget is compared with the sum of MISSING-item costs only. A recipe matches the budget when missing cost <= budget.
- Max 6 people in total (adults + children), min 1 adult.
- Measurement method for Lighthouse (used everywhere below): Lighthouse mobile preset, default simulated throttling, production build served locally (`vite build` + `vite preview`), median of 3 runs.

## User stories

US-1: As a visitor, I want a welcome screen with a language choice, so that I can use the site in Arabic or English.
  Acceptance criteria:
  - AC-1.1: On first load `<html>` has `lang="ar"` and `dir="rtl"`; Arabic is the default with no user action.
  - AC-1.2: The welcome screen shows a greeting and an Arabic/English switcher; choosing English sets `lang="en"` and `dir="ltr"` and every visible UI string and recipe/ingredient name switches to English (Playwright: no Arabic-script text remains on the screen except the language button label itself).
  - AC-1.3: Choosing Arabic sets `lang="ar"` `dir="rtl"`; no English UI strings remain except the language button label and brand name.
  - AC-1.4: The chosen language persists across all wizard screens during the session (same-tab navigation, including back).
  - AC-1.5: Layout is mirrored in RTL (Playwright: back button is at the inline-start side, steppers/grids flow right-to-left; CSS uses logical properties, no hard-coded left/right offsets for layout).
  - AC-1.6: Every user-facing string exists in both languages in one translation file; a unit test fails if any key is missing in either language.

US-2: As a visitor, I want to choose one or more meal types, so that results fit when I eat.
  Acceptance criteria:
  - AC-2.1: Four icon buttons: breakfast, lunch, dinner, snack, each with a visible text label in the current language.
  - AC-2.2: Multi-select; selected state is shown by more than colour (check mark or border) and exposed via `aria-pressed` or checked state.
  - AC-2.3: "Next" is disabled until at least one meal type is selected.
  - AC-2.4: Results only include recipes whose meal types intersect the selection.

US-3: As a visitor, I want to set the number of adults and children, so that quantities and cost match my household.
  Acceptance criteria:
  - AC-3.1: Two steppers (adults, children) with + and - buttons; adults min 1, children min 0.
  - AC-3.2: adults + children never exceeds 6: the + buttons become disabled (and `aria-disabled`/disabled is set) at total 6; the - button of adults is disabled at 1.
  - AC-3.3: Defaults: 2 adults, 0 children (A-4).
  - AC-3.4: The current counts are announced to assistive tech (`aria-live` or labelled output) and visible as numbers.
  - AC-3.5: Unit test: with CHILD_PORTION = 0.5, 2 adults + 2 children yields a multiplier of 3.0; 1 adult + 0 children yields 1.0; 4 adults + 2 children yields 5.0.
  - AC-3.6: Changing the constant value in the config file (e.g. to 0.6) changes the multiplier with no other code edit (unit test imports the constant; no literal 0.5 used elsewhere in `src/`, verified by grep).

US-4: As a visitor, I want to mark ingredients I already have, so that I only pay for what is missing.
  Acceptance criteria:
  - AC-4.1: Grid of icon buttons (icon + localized name) for all non-staple ingredients used by recipes; multi-select; zero selections allowed.
  - AC-4.2: Pantry staples (salt, pepper, oil, water) are NOT shown in the grid.
  - AC-4.3: Selected ingredients are counted as "You already have" in results and detail views.
  - AC-4.4: Selection state is kept when the user goes back and forward (see AC-G6).

US-5: As a visitor, I want to mark the equipment I have, so that I only see recipes I can cook.
  Acceptance criteria:
  - AC-5.1: Five icon buttons: air fryer, oven, microwave, pot/stovetop, pan; multi-select with text labels.
  - AC-5.2: A recipe appears only if EVERY equipment item it requires is selected; recipes requiring no equipment (e.g. salads) always pass this filter. (Test with fixtures: recipe needing oven is absent when oven not selected.)
  - AC-5.3: Zero selection allowed; then only no-equipment recipes can appear.

US-6: As a visitor with allergies or dislikes, I want matching recipes removed, so that I never see food I cannot eat.
  Acceptance criteria:
  - AC-6.1: Icon buttons, multi-select, for the allergen/dislike tags used in recipe data (at minimum: gluten, dairy, eggs, nuts, peanuts, sesame, fish, shellfish, soy, meat/chicken-type dislikes as defined in data; final list derived from the data, A-8).
  - AC-6.2: Exclusion rule (unit test over ALL recipes and for EACH allergen tag individually and in combination): if a tag is selected, no recipe whose `allergens` array contains that tag appears in results. Zero recipes with a selected allergen may ever be returned.
  - AC-6.3: Exclusion applies regardless of other filters and regardless of whether the user marked the offending ingredient as "on hand".
  - AC-6.4: Data integrity test: every recipe has an `allergens` array (may be empty), and every allergen tag is derived consistently from ingredient tags (a recipe containing an ingredient tagged `dairy` must list `dairy`).
  - AC-6.5: The notice "Always check the product label if you have an allergy." (Arabic equivalent in the translation file) is visible on the allergy screen AND on the results screen, without scrolling past it being required on the allergy screen at 375x667.

US-7: As a visitor, I want to set my budget, so that I see only meals I can afford to buy.
  Acceptance criteria:
  - AC-7.1: A slider (with a visible numeric value and +/- buttons for precise change) from 20 to 1000 SAR, step 5 (A-5); value shown with the SAR label in the current language.
  - AC-7.2: Values below 20 or above 1000 cannot be set (clamped); default 100 SAR (A-6).
  - AC-7.3: The slider has an accessible name and `aria-valuemin=20`, `aria-valuemax=1000`, `aria-valuenow`.
  - AC-7.4: Missing-only comparison (unit test): a recipe whose full cost is 150 SAR but missing cost is 40 SAR appears with budget 50 and is absent with budget 30.
  - AC-7.5: A recipe with missing cost exactly equal to the budget appears (<=).

US-8: As a visitor, I want a results list, so that I can pick a recipe.
  Acceptance criteria:
  - AC-8.1: Each result card shows: recipe name (current language), photo or icon, meal type label(s), and "approx. cost of missing ingredients" in SAR (rounded to the nearest whole SAR, label includes the word "approximate"/"تقريبي").
  - AC-8.2: A recipe with nothing missing shows a "You have everything" label and cost 0 SAR.
  - AC-8.3: Results are sorted by missing cost ascending, then name (A-7).
  - AC-8.4: The results screen shows "Prices last updated: <date>" read from `prices.json` (`lastUpdated`, ISO date), formatted for the current language. While any price has `needs_review: true`, the screen also shows a visible "sample prices, not final" notice.
  - AC-8.5: The allergy label notice (AC-6.5) is visible on this screen.
  - AC-8.6: Results update correctly for the full filter: meal type AND equipment AND allergens AND budget (Playwright test with at least 3 fixed scenarios and their expected recipe-id lists).

US-9: As a visitor, I want to open a recipe and see what I have and what I must buy.
  Acceptance criteria:
  - AC-9.1: Detail view lists ingredients in two sections: "You already have" and "You need to buy".
  - AC-9.2: Each "need to buy" row shows localized name, required quantity with unit, and approximate cost in SAR; the section footer shows the total, which equals the sum of rows (before rounding of display; displayed total is the rounded sum of unrounded costs, test shows consistency within 1 SAR).
  - AC-9.3: Pantry staples appear under "You already have" (marked "at home") with no price, for every recipe.
  - AC-9.4: Quantities scale: for a recipe with 200 g rice per adult at 8 SAR/kg, 2 adults + 2 children (multiplier 3.0) needs 0.6 kg and costs 4.80 SAR (unit test with these exact numbers, kg/g conversion handled in one function).
  - AC-9.5: Cost is proportional: a 0.3 kg requirement at 10 SAR/kg costs 3.00 SAR, not 10 (unit test).
  - AC-9.6: The detail view also shows meal type(s), required equipment and the people count used; basic preparation steps are shown (A-9).
  - AC-9.7: The allergy label notice is also shown in the detail view.

US-10: As a visitor, I want a friendly message when nothing matches, so that I know what to change.
  Acceptance criteria:
  - AC-10.1: When the filtered list is empty, the results screen shows a friendly message (localized) and a primary button "Change budget or choices" that navigates to the budget screen with all prior selections intact.
  - AC-10.2: The empty state is reachable by Playwright test (e.g. budget 20, no ingredients on hand, no equipment) and contains no recipe cards.
  - AC-10.3: The no-results screen still has the back button and the allergy notice.

US-11: As a visitor, I want a back option on every screen without losing my choices.
  Acceptance criteria:
  - AC-11.1: Every screen except Welcome shows a back button at the top (>= 44x44 px); the Welcome screen has none (nothing earlier) (A-10). The recipe detail view's back returns to the results list.
  - AC-11.2: Back goes to the previous step; all selections (meal types, people, ingredients, equipment, allergies, budget, language) are preserved (Playwright: select values on every step, go back through all screens, then forward; all values are still selected/equal).
  - AC-11.3: The browser/phone system back button behaves the same as the in-app back (history-based routing); it never leaves the site mid-wizard unexpectedly and never loses state.
  - AC-11.4: Returning from the detail view to the results keeps the list and scroll position as it was.
  - AC-11.5: A reload mid-wizard may reset state, but must not show a blank or broken page (falls back to Welcome).

## Global acceptance criteria (always included)
- AC-G1: Every page is usable at 375px width with no horizontal scroll (`document.documentElement.scrollWidth <= 375` on every screen and state, Playwright viewport 375x667) and tap targets >= 44x44 px (Playwright bounding-box check on all buttons, links, steppers, slider thumb or its +/- controls, grid buttons). The layout also works at 1280px desktop width with no overlap and readable content width (content container with a max width, A-11).
- AC-G2: Lighthouse scores >= 90 for Performance, Accessibility, Best Practices and SEO on key pages (Welcome, Results, Recipe detail). Method: Lighthouse mobile preset, default simulated throttling, production build via `vite preview`, median of 3 runs per page and per category, in Arabic (default) language.
- AC-G3: Every form control validates input, shows clear localized errors and submits successfully with valid data (wizard steps: "Next" blocked with a clear message when a rule is unmet, such as no meal type selected; steppers and budget clamp to limits; a full valid run reaches Results).
- AC-G4: No critical/serious axe accessibility violations (axe-core via Playwright, 0 critical and 0 serious) on every screen, in both Arabic and English, including the empty state and recipe detail. Also: visible keyboard focus, text contrast >= 4.5:1, all icon-only buttons have accessible names, focus moves to the screen heading on screen change.
- AC-G5: All security requirements enforced by the security agent pass. Applicable here: no third-party requests, no stored personal data, no `eval`/`dangerouslySetInnerHTML` on data, dependency audit with no high/critical advisories (`npm audit --omit=dev`), CSP meta or header restricting to `self` for scripts/styles/images/fonts/connect. Not applicable (no server, no accounts): Turnstile, rate limiting, authentication, CSRF.
- AC-G6: State is kept when going back and forward (see AC-11.2); tested across all steps.
- AC-G7: No third-party requests: Playwright records all network requests during a full wizard run in both languages; every request origin equals the app origin (0 external hosts). No CDN fonts, no analytics, no external images or icon fonts; fonts are self-hosted or system fonts.
- AC-G8: No personal data stored: after a full run, `localStorage`, `sessionStorage`, cookies and IndexedDB contain no user-entered data. Allowed: nothing, or only the language preference key (`lang`) if used (A-12). Verified by Playwright. No forms ask for a name, email, phone or location.
- AC-G9: Data module boundary: all reading of recipes, ingredients, prices and equipment goes through ONE module `src/data/dataSource.js` (exports async-friendly functions, e.g. `getRecipes`, `getIngredients`, `getPrices`, `getPricesLastUpdated`). Verified by grep/lint rule: no file outside `src/data/` imports a `.json` data file; components import only from `dataSource`.
- AC-G10: Cost logic lives in ONE well-commented file (`src/logic/cost.js` or similar) with unit tests for AC-3.5, AC-7.4, AC-9.4, AC-9.5, AC-C1..C5 below; screens contain no cost arithmetic.
- AC-G11: Code is readable for a beginner: each source file starts with a short header comment explaining its purpose; config constants (CHILD_PORTION, PANTRY_STAPLES, budget min/max, max people) are in the config file with comments.
- AC-G12: `npm install`, `npm run dev`, `npm run build`, `npm test` all succeed locally on a clean checkout, with a README listing these commands. No deploy configuration is added.
- AC-G13: Language switcher is available on the Welcome screen; the language can also be changed from other screens only if A-13 holds (default: Welcome only).
- AC-G14: Respects `prefers-reduced-motion` (no large animations when set).

## Cost-rule acceptance criteria (unit tests on the cost module)
- AC-C1: Child portion: for any recipe quantity q, 1 adult + 2 children requires q x 2.0; the value 0.5 appears in exactly one place (config).
- AC-C2: Proportional cost: cost = required quantity x unit price; no rounding to whole packs.
- AC-C3: Missing-only: an ingredient listed as on hand contributes 0 to the missing cost and 0 to the budget comparison; recipe passes budget iff missing cost <= budget.
- AC-C4: Pantry staples: salt, pepper, cooking oil and water are never in the "need to buy" list, never priced, and never affect cost, even if absent from `prices.json`; the list is read from config, so editing the config changes behaviour with no other edits.
- AC-C5: Rounding: costs are computed unrounded and rounded only for display (nearest whole SAR on cards, 2 decimals or nearest 0.5 on rows, A-14).
- AC-C6: Every non-staple ingredient used by any recipe has a price entry; a data test fails otherwise (so a recipe can never show a missing price).

## Data acceptance criteria
- AC-D1: Recipe count is between 30 and 40 inclusive (data test counts `recipes.json`).
- AC-D2: Each recipe has: id, Arabic name, English name (both non-empty), meal types (>=1), equipment list (may be empty), allergen tags (may be empty), ingredients with quantity per ONE adult and unit, steps (Arabic and English), image or icon reference.
- AC-D3: Every ingredient has Arabic and English names, a unit (kg, piece or litre) and an icon reference.
- AC-D4: Every price entry in `prices.json` has ingredient id, unit, price in SAR and `needs_review: true` while it is a sample; the file has a top-level `lastUpdated` ISO date. Data test: if `isSample` is true, at least one entry carries `needs_review: true` (checked entries may be `false`); if `isSample` is false, no entry carries `needs_review: true`.
- AC-D5: Prices are stored per ingredient in a structure that can later hold per-store prices (e.g. `prices` keyed by ingredient with a `general` price list entry); no store selector, store list or store logo exists in the UI (Playwright: no such elements; grep for supermarket names in `src/` returns nothing).
- AC-D6: Recipes cover all four meal types with at least 5 recipes each and include at least 5 recipes that need no equipment, so the empty-equipment path yields results.
- AC-D7: Data integrity test: every ingredient id referenced by a recipe exists; no duplicate ids; no unit mismatches between recipe and price.

## Assets and credits
- AC-A1: Only icons/photos with clear free licences are bundled and served locally; native emoji rendered by the viewer's operating-system font and original in-repo SVG glyphs are allowed, and no third-party icon asset is hotlinked.
- AC-A2: `CREDITS.md` exists in the project root and lists every bundled third-party asset (name, author, source URL, licence, attribution). If none are bundled it says so explicitly, and it lists the own-work assets (original CC0 SVG glyphs) and the emoji and system-font statement. Every file under `public/` is covered by an entry (script or manual checklist for QA).
- AC-A3: No supermarket names or logos anywhere in UI, data or assets.
- AC-A4: All images have meaningful `alt` text (or empty alt when decorative) and explicit width/height to avoid layout shift.

## Data entities
- Recipe: id, name {ar, en}, mealTypes[], equipment[], allergens[], ingredients[{ingredientId, quantityPerAdult, unit}], steps {ar[], en[]}, image/icon.
- Ingredient: id, name {ar, en}, unit (kg | piece | litre), icon, isStaple (derived from config), tags[] (allergen tags).
- Price: ingredientId, unit, priceSAR, needs_review; file-level lastUpdated. (Future: storeId.)
- Equipment: id (airFryer, oven, microwave, pot, pan), name {ar, en}, icon.
- AllergyTag: id, name {ar, en}, icon.
- Session state (in memory only): language, mealTypes[], adults, children, ingredientsOnHand[], equipment[], excludedTags[], budget.
- Config: CHILD_PORTION, PANTRY_STAPLES, MAX_PEOPLE (6), BUDGET_MIN (20), BUDGET_MAX (1000), BUDGET_STEP, DEFAULT_BUDGET.

## Non-goals
- No backend, no database server, no sync, no admin panel.
- No login, accounts, or any personal data; no analytics or third-party requests.
- No stores: no store selector, store list, store logos or per-store prices (structure only allows it later).
- No deploy, hosting setup, domain or spending; local run only.
- No payments, shopping list export, saved favourites, history, user-submitted recipes, nutrition/calorie data.
- No features beyond BRIEF.md (ask the owner first).
- Turnstile, rate limiting, authentication and CSRF are not applicable (no server, no accounts).

## Open questions (none block the build; default applies)
- OQ-1: Should the language switcher also appear on screens after Welcome? Default: Welcome only (A-13), per BRIEF.
- OQ-2: Exact final list of allergen/dislike tags. Default: derived from the seeded recipes (A-8); owner may add more later via JSON.
- OQ-3: Real prices and the date they apply. Default: sample prices with `needs_review: true` and a `lastUpdated` of the build date until the owner supplies the list.

## Assumptions
- A-1: Phone-first, desktop tolerated (centred max-width container) — owner decision.
- A-2: No stores in v1; one general approximate price list — owner decision.
- A-3: CHILD_PORTION = 0.5; budget compares missing-only; salt, pepper, oil, water assumed at home; max 6 people; owner supplies real prices later — owner decisions.
- A-4: Default people = 2 adults, 0 children — typical small household.
- A-5: Budget step = 5 SAR — fine enough for a 20-1000 range on a phone.
- A-6: Default budget = 100 SAR — middle of the common range for one meal.
- A-7: Results sorted cheapest missing cost first — best fit for a budget-focused audience.
- A-8: Allergy/dislike list is derived from the seeded recipes (likely gluten, dairy, eggs, nuts, peanuts, sesame, fish, shellfish, plus dislikes such as chicken, beef, lamb, onion) — keeps filters meaningful.
- A-9: Each recipe includes 3-6 short preparation steps in both languages, shown on the detail view — a recipe without steps is not useful; no extra feature screens.
- A-10: Welcome has no back button because no earlier screen exists; every other screen has one — reading of "back on every screen".
- A-11: Desktop content max width about 480-640px, centred — keeps one phone-style layout.
- A-12: The only storage allowed is the in-memory app state; a `lang` preference in localStorage is permitted only if QA confirms it is not personal data (default: no storage at all).
- A-13: Language switch is on Welcome only — matches BRIEF.
- A-14: Display rounding: whole SAR on cards, 2 decimals on detail rows — enough precision for "approximate".
- A-15: Currency symbol "SAR" / "ر.س" and Western digits (0-9) in both languages for consistency — simpler tests, widely readable in KSA.
- A-16: Wizard is client-side routing (React Router or equivalent hash routing) so the system back button works with a static host and no server config.
- A-17: Unit conversion: recipes may use grams/ml internally and convert to kg/litre for pricing in one function; "piece" quantities stay in pieces.
- A-18: Icons are native emoji plus original CC0 SVG glyphs; no third-party icon set is used. Food photos are optional; if no free photo is found for a recipe, an icon is shown.
- A-19: Test stack: Vitest for unit tests, Playwright for flows, axe-core via Playwright, Lighthouse CLI.

## Changelog
- 2026-11-23: created
- 2026-11-23: spec-gap, icon approach changed by architect (native emoji + original CC0 SVG glyphs, no icon files or third-party icon set); reworded AC-A1, AC-A2 and A-18 only, no thresholds or methods changed.
- 2026-11-28: owner decision, AC-D4 relaxed (was: 100 percent of entries `needs_review: true` while sample); matching D-SAMPLE rule in ARCHITECTURE.md and validator.

## Added after v1: send meals by WhatsApp (owner request, 2026-12-05)

- AC-W1: each result card has a tick box under it; ticks stay while moving between screens (kept in memory only).
- AC-W2: with nothing ticked the send button is disabled; with one or more it is a link to `wa.me` with the ticked meals, people, one combined list of missing ingredients, the approximate total, the allergy notice, the sample-price notice while it applies, and the site address. Each meal in the message is followed by the allergens it contains.
- AC-W3: nothing is sent or requested until the user opens the link; no phone number is asked for or stored.
- AC-W4: only meals still shown in the results are included.
- The site is now deployed at https://wesh-natbukh.vercel.app/ (this replaces the version-1 "no deploy" limit).

## Added after v1: choose a specific meal (owner request, 2026-12-05)

- AC-M1: Welcome has a second button that opens a list of every meal with a name search (Arabic spelling differences ignored).
- AC-M2: a meal opened there lets the user set adults and children, prices every non-staple ingredient, and can be sent by WhatsApp.
- AC-M3: because this path skips the allergy question, the meal page shows its allergen tags (or says there are none and to check the ingredients) plus the allergy notice. If allergens were excluded earlier in the same visit, a meal that has one of them stays available but is marked in the list and shows a warning naming them on its page.
