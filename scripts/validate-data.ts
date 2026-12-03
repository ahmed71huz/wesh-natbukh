/**
 * FILE: scripts/validate-data.ts
 * PURPOSE: Checks the five JSON data files against the rules in ARCHITECTURE 4.6 (codes D-COUNT ... D-SANITY).
 * USED BY: `npm run validate:data` (exit code 1 on any error) and tests/unit/validateData.test.ts.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PANTRY_STAPLES } from '../src/config/config';
import { EQUIPMENT_IDS, MEAL_TYPES } from '../src/data/types';
import { SVG_GLYPH_NAMES } from '../src/data/glyphNames';

export interface ValidateInput {
  recipes: unknown;
  ingredients: unknown;
  prices: unknown;
  equipment: unknown;
  allergens: unknown;
  svgGlyphNames: readonly string[]; // CLI: SVG_GLYPH_NAMES (no file check)
  staples: readonly string[]; // PANTRY_STAPLES
}

// Fewest and most recipes the app may ship with.
export const MIN_RECIPES = 30;
export const MAX_RECIPES = 40;
// Cheapest allowed full cost of one recipe for one adult. 6 adults x 3.5 = 21 > the 20 SAR minimum budget,
// so the "empty" scenario can never show a recipe. Do not lower it; add a realistic ingredient instead.
export const MIN_ADULT_FULL_COST_SAR = 3.5;

// Above this full cost per adult a recipe is reported as a warning.
const SANITY_MAX_COST_SAR = 60;
// Allowed single quantity per adult, in grams or millilitres (warning outside).
const SANITY_MIN_QTY = 1;
const SANITY_MAX_QTY = 2000;
// Tolerance for float noise when comparing costs.
const EPS = 1e-9;

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ARABIC = /[؀-ۿ]/;
const ICON_EMOJI =
  /^(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|\p{Regional_Indicator}{2})$/u;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

type Rec = Record<string, unknown>;

function isRec(v: unknown): v is Rec {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function strArr(v: unknown): string[] {
  return arr(v).filter((x): x is string => typeof x === 'string');
}
function sameSet(a: readonly string[], b: readonly string[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  return sa.size === sb.size && [...sa].every((x) => sb.has(x));
}

/**
 * Supermarket names are built from small pieces at runtime so this file holds no brand literal.
 * Each name matches only as a whole word (not inside a longer word).
 */
function buildStorePattern(): RegExp {
  const j = (...parts: string[]) => parts.join('');
  const names = [
    j('pan', 'da'), j('tami', 'mi'), j('dan', 'ube'), j('carre', 'four'), j('lu', 'lu'), j('oth', 'aim'),
    j('ne', 'sto'), j('bin', 'dawood'), j('bin ', 'dawood'), j('wal', 'mart'), j('tes', 'co'), j('al', 'di'), j('cost', 'co'),
    j('بن', 'ده'), j('التم', 'يمي'),
    j('الدا', 'نوب'), j('كار', 'فور'),
    j('لو', 'لو'), j('العث', 'يم'), j('نس', 'تو'),
  ];
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
}

/** True when a recipe unit can be priced in the given ingredient unit. */
function unitCompatible(recipeUnit: string, ingredientUnit: string): boolean {
  if (ingredientUnit === 'kg') return recipeUnit === 'g' || recipeUnit === 'kg';
  if (ingredientUnit === 'litre') return recipeUnit === 'ml' || recipeUnit === 'litre';
  if (ingredientUnit === 'piece') return recipeUnit === 'piece';
  return false;
}
/** Quantity in the price unit (g -> kg, ml -> litre). Only call when unitCompatible is true. */
function toPriceUnit(q: number, recipeUnit: string): number {
  return recipeUnit === 'g' || recipeUnit === 'ml' ? q / 1000 : q;
}

export function validateData(input: ValidateInput): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (code: string, msg: string) => errors.push(`${code}: ${msg}`);

  // ---- top-level shapes (a wrong shape stops the run: nothing else can be checked) ----
  if (!Array.isArray(input.recipes)) err('D-COUNT', 'recipes.json must be an array');
  if (!Array.isArray(input.ingredients)) err('D-ID', 'ingredients.json must be an array');
  if (!Array.isArray(input.allergens)) err('D-ID', 'allergens.json must be an array');
  if (!Array.isArray(input.equipment)) err('D-ID', 'equipment.json must be an array');
  if (!isRec(input.prices) || !isRec(input.prices.prices)) {
    err('D-PRICE', 'prices.json must be an object with a "prices" object');
  }
  if (errors.length > 0) return { errors, warnings };

  const recipes = arr(input.recipes);
  const ingredients = arr(input.ingredients);
  const allergens = arr(input.allergens);
  const equipment = arr(input.equipment);
  const pricesFile = input.prices as Rec;
  const priceMap = pricesFile.prices as Rec;
  const staples = input.staples;
  const glyphs = new Set(input.svgGlyphNames);

  // ---- D-COUNT ----
  if (recipes.length < MIN_RECIPES || recipes.length > MAX_RECIPES) {
    err('D-COUNT', `recipes must be ${MIN_RECIPES} to ${MAX_RECIPES}, found ${recipes.length}`);
  }

  const entityKinds: [string, unknown[]][] = [
    ['recipe', recipes],
    ['ingredient', ingredients],
    ['equipment', equipment],
    ['allergen', allergens],
  ];

  // ---- D-ID ----
  for (const [kind, list] of [entityKinds[0]!, entityKinds[1]!, entityKinds[3]!]) {
    const seen = new Set<string>();
    for (const e of list) {
      const id = isRec(e) ? str(e.id) : '';
      if (!KEBAB.test(id)) err('D-ID', `${kind} id "${id}" is not kebab-case`);
      else if (seen.has(id)) err('D-ID', `${kind} id "${id}" is duplicated`);
      seen.add(id);
    }
  }
  const equipIds = equipment.map((e) => (isRec(e) ? str(e.id) : ''));
  if (equipIds.length !== EQUIPMENT_IDS.length || !sameSet(equipIds, EQUIPMENT_IDS)) {
    err('D-ID', `equipment ids must be exactly ${EQUIPMENT_IDS.join(', ')} (found ${equipIds.join(', ')})`);
  }

  // ---- D-NAME and D-ICON / D-ICON-SVG on every entity ----
  for (const [kind, list] of entityKinds) {
    for (const e of list) {
      const rec = isRec(e) ? e : {};
      const id = str(rec.id) || '?';
      const name = isRec(rec.name) ? rec.name : {};
      const ar = str(name.ar);
      const en = str(name.en);
      if (ar.trim() === '' || en.trim() === '') err('D-NAME', `${kind} "${id}" needs a non-empty ar and en name`);
      else {
        if (!ARABIC.test(ar)) err('D-NAME', `${kind} "${id}" ar name has no Arabic script`);
        if (ARABIC.test(en)) err('D-NAME', `${kind} "${id}" en name contains Arabic script`);
      }
      const icon = rec.icon;
      if (typeof icon === 'string' && icon.startsWith('svg:') && icon === icon.trim()) {
        const glyph = icon.slice(4);
        if (!KEBAB.test(glyph) || !glyphs.has(glyph)) {
          err('D-ICON-SVG', `${kind} "${id}" icon "${icon}" is not a known svg glyph name`);
        }
      } else if (typeof icon !== 'string' || icon === '' || icon !== icon.trim() || !ICON_EMOJI.test(icon)) {
        err('D-ICON', `${kind} "${id}" icon ${JSON.stringify(icon)} must be one emoji or svg:<name>`);
      }
    }
  }

  // ---- lookups ----
  const ingById = new Map<string, Rec>();
  for (const i of ingredients) if (isRec(i)) ingById.set(str(i.id), i);
  const tagIds = new Set(allergens.map((a) => (isRec(a) ? str(a.id) : '')));
  const isStaple = (id: string) => staples.includes(id);

  // ---- recipes ----
  const mealCount = new Map<string, number>(MEAL_TYPES.map((m) => [m, 0]));
  let noEquipment = 0;
  const usedIngredients = new Set<string>();

  for (const r of recipes) {
    const rec = isRec(r) ? r : {};
    const id = str(rec.id) || '?';

    // D-MEAL
    const meals = arr(rec.mealTypes);
    if (meals.length < 1 || !meals.every((m) => typeof m === 'string' && (MEAL_TYPES as readonly string[]).includes(m))) {
      err('D-MEAL', `recipe "${id}" needs at least one known meal type`);
    }
    for (const m of new Set(strArr(meals))) mealCount.set(m, (mealCount.get(m) ?? 0) + 1);

    // D-EQUIP
    const eq = arr(rec.equipment);
    if (!Array.isArray(rec.equipment) || !eq.every((x) => typeof x === 'string' && (EQUIPMENT_IDS as readonly string[]).includes(x))) {
      err('D-EQUIP', `recipe "${id}" uses unknown equipment`);
    }
    if (Array.isArray(rec.equipment) && eq.length === 0) noEquipment += 1;

    // D-INGR / D-UNIT
    const seenIng = new Set<string>();
    const carried = new Set<string>();
    let fullCost = 0;
    for (const line of arr(rec.ingredients)) {
      const l = isRec(line) ? line : {};
      const ingId = str(l.ingredientId);
      const ing = ingById.get(ingId);
      if (!ing) {
        err('D-INGR', `recipe "${id}" uses unknown ingredient "${ingId}"`);
        continue;
      }
      if (seenIng.has(ingId)) err('D-INGR', `recipe "${id}" lists ingredient "${ingId}" twice`);
      seenIng.add(ingId);
      usedIngredients.add(ingId);
      const qty = l.quantityPerAdult;
      const qtyOk = typeof qty === 'number' && Number.isFinite(qty) && qty > 0;
      if (!qtyOk) err('D-INGR', `recipe "${id}" ingredient "${ingId}" quantity must be a number > 0`);
      for (const t of strArr(ing.tags)) carried.add(t);

      const unit = str(l.unit);
      const compatible = unitCompatible(unit, str(ing.unit));
      if (!compatible) err('D-UNIT', `recipe "${id}" unit "${unit}" does not fit ingredient "${ingId}" (${str(ing.unit)})`);

      if (qtyOk && compatible) {
        const base = unit === 'kg' || unit === 'litre' ? qty * 1000 : qty;
        if (unit !== 'piece' && (base < SANITY_MIN_QTY || base > SANITY_MAX_QTY)) {
          warnings.push(`D-SANITY: recipe "${id}" quantity ${qty} ${unit} of "${ingId}" is outside 1 g to 2 kg per adult`);
        }
        if (!isStaple(ingId)) {
          const entry = priceMap[ingId];
          const general = isRec(entry) ? entry.general : undefined;
          const p = isRec(general) ? general.priceSAR : undefined;
          if (typeof p === 'number' && Number.isFinite(p)) fullCost += toPriceUnit(qty, unit) * p;
        }
      }
    }
    if (fullCost < MIN_ADULT_FULL_COST_SAR - EPS) {
      err('D-MINCOST', `recipe "${id}" costs ${fullCost.toFixed(2)} SAR per adult, minimum is ${MIN_ADULT_FULL_COST_SAR}`);
    }
    if (fullCost > SANITY_MAX_COST_SAR) {
      warnings.push(`D-SANITY: recipe "${id}" costs ${fullCost.toFixed(2)} SAR per adult (over ${SANITY_MAX_COST_SAR})`);
    }

    // D-ALLERGEN (recipe level)
    const tags = strArr(rec.allergens);
    if (!Array.isArray(rec.allergens) || !tags.every((t) => tagIds.has(t))) {
      err('D-ALLERGEN', `recipe "${id}" has an unknown allergen tag`);
    }
    if (!sameSet(tags, [...carried])) {
      err('D-ALLERGEN', `recipe "${id}" allergens [${tags.join(', ')}] differ from its ingredients' tags [${[...carried].join(', ')}]`);
    }

    // D-STEPS
    const steps = isRec(rec.steps) ? rec.steps : {};
    const sAr = arr(steps.ar);
    const sEn = arr(steps.en);
    const stepsOk = (s: unknown[]) => s.length >= 3 && s.length <= 6 && s.every((x) => typeof x === 'string' && x.trim() !== '');
    if (!stepsOk(sAr) || !stepsOk(sEn) || sAr.length !== sEn.length) {
      err('D-STEPS', `recipe "${id}" needs 3 to 6 non-empty steps in ar and en, same count`);
    }
  }

  // D-MEAL totals, D-EQUIP total
  for (const m of MEAL_TYPES) {
    if ((mealCount.get(m) ?? 0) < 5) err('D-MEAL', `meal type "${m}" has fewer than 5 recipes`);
  }
  if (noEquipment < 5) err('D-EQUIP', `only ${noEquipment} recipes need no equipment, at least 5 required`);

  // ---- D-ALLERGEN (data level) ----
  const carriedAll = new Set<string>();
  for (const ing of ingById.values()) {
    for (const t of strArr(ing.tags)) {
      carriedAll.add(t);
      if (!tagIds.has(t)) err('D-ALLERGEN', `ingredient "${str(ing.id)}" has unknown tag "${t}"`);
    }
  }
  for (const t of tagIds) {
    if (t !== '' && !carriedAll.has(t)) err('D-ALLERGEN', `allergen tag "${t}" is not carried by any ingredient`);
  }

  // ---- D-STAPLES ----
  for (const s of staples) {
    if (!ingById.has(s)) err('D-STAPLES', `staple "${s}" is missing from ingredients.json`);
    if (s in priceMap) err('D-STAPLES', `staple "${s}" must not have a price entry`);
  }

  // ---- D-PRICE and D-ORPHAN ----
  for (const [ingId, ing] of ingById) {
    if (isStaple(ingId)) continue;
    if (!usedIngredients.has(ingId)) {
      err('D-ORPHAN', `ingredient "${ingId}" is used by no recipe`);
      continue;
    }
    const entry = priceMap[ingId];
    const general = isRec(entry) ? entry.general : undefined;
    if (!isRec(general)) {
      err('D-PRICE', `ingredient "${ingId}" has no general price`);
      continue;
    }
    if (general.unit !== ing.unit) err('D-PRICE', `price unit of "${ingId}" must be ${str(ing.unit)}`);
    const p = general.priceSAR;
    if (typeof p !== 'number' || !Number.isFinite(p) || p <= 0) err('D-PRICE', `price of "${ingId}" must be a number > 0`);
  }
  for (const key of Object.keys(priceMap)) {
    if (!ingById.has(key)) err('D-PRICE', `price entry "${key}" is for an unknown ingredient`);
  }

  // ---- D-SAMPLE ----
  const date = str(pricesFile.lastUpdated);
  const m = DATE_RE.exec(date);
  let dateOk = false;
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const da = Number(m[3]);
    const d = new Date(Date.UTC(y, mo - 1, da));
    dateOk = d.getUTCFullYear() === y && d.getUTCMonth() === mo - 1 && d.getUTCDate() === da;
  }
  if (!dateOk) err('D-SAMPLE', `lastUpdated "${date}" is not a real YYYY-MM-DD date`);
  if (pricesFile.currency !== 'SAR') err('D-SAMPLE', 'currency must be SAR');
  if (typeof pricesFile.isSample !== 'boolean') err('D-SAMPLE', 'isSample must be true or false');
  else {
    // Owner decision 2026-11-28: a mixed file is fine while isSample is true.
    let flagged = 0;
    for (const entry of Object.values(priceMap)) {
      const general = isRec(entry) ? entry.general : undefined;
      if (isRec(general) && general.needs_review === true) flagged += 1;
    }
    if (pricesFile.isSample && flagged === 0) {
      err('D-SAMPLE', 'isSample is true so at least one price must have needs_review true');
    }
    if (!pricesFile.isSample && flagged > 0) {
      err('D-SAMPLE', `isSample is false so no price may have needs_review true (${flagged} found)`);
    }
  }

  // ---- D-NOSTORE ----
  const text = JSON.stringify({
    r: input.recipes,
    i: input.ingredients,
    p: input.prices,
    e: input.equipment,
    a: input.allergens,
  });
  if (buildStorePattern().test(text)) err('D-NOSTORE', 'a supermarket name appears in the data');
  for (const [ingId, entry] of Object.entries(priceMap)) {
    const extra = isRec(entry) ? Object.keys(entry).filter((k) => k !== 'general') : [];
    if (extra.length > 0) err('D-NOSTORE', `price entry "${ingId}" has keys besides "general": ${extra.join(', ')}`);
  }

  // ---- D-REQ ----
  const recipeIds = new Set(recipes.map((r) => (isRec(r) ? str(r.id) : '')));
  for (const id of ['chicken-kabsa', 'mujaddara', 'shakshuka']) {
    if (!recipeIds.has(id)) err('D-REQ', `required recipe "${id}" is missing`);
  }
  for (const t of ['gluten', 'eggs', 'dairy', 'nuts']) {
    if (!tagIds.has(t)) err('D-REQ', `required allergen tag "${t}" is missing`);
  }

  return { errors, warnings };
}

// ---------------------------------------------------------------- CLI (only when run directly)
function readJson(name: string): unknown {
  const file = fileURLToPath(new URL(`../src/data/json/${name}.json`, import.meta.url));
  return JSON.parse(readFileSync(file, 'utf8')) as unknown;
}

function main(): void {
  let result: { errors: string[]; warnings: string[] };
  try {
    result = validateData({
      recipes: readJson('recipes'),
      ingredients: readJson('ingredients'),
      prices: readJson('prices'),
      equipment: readJson('equipment'),
      allergens: readJson('allergens'),
      svgGlyphNames: SVG_GLYPH_NAMES,
      staples: PANTRY_STAPLES,
    });
  } catch (e) {
    process.stderr.write(`validate-data: cannot read the data files: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  }
  for (const w of result.warnings) process.stdout.write(`warning ${w}\n`);
  for (const e of result.errors) process.stderr.write(`error ${e}\n`);
  if (result.errors.length > 0) {
    process.stderr.write(`validate-data: ${result.errors.length} error(s)\n`);
    process.exit(1);
  }
  process.stdout.write(`validate-data: OK (${result.warnings.length} warning(s))\n`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
