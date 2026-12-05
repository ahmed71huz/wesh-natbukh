/**
 * FILE: tests/unit/guards.test.ts
 * PURPOSE: Source-scanning guard tests. They read the real files under src/ and public/ and fail if a rule from
 *          ARCHITECTURE.md is broken (no 0.5 outside config, no console, no URLs, RTL-safe CSS, headers, test ids...).
 *          Every scan has a "self-test": a bad sample, built at run time, that the scan must flag. Without it a
 *          broken scan would stay green forever.
 * USED BY: `npm run test`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = join(ROOT, 'src');
const PUBLIC = join(ROOT, 'public');

// ---------- helpers ----------

/** All files under `dir` (recursive) whose name ends with one of `exts`. */
function listFiles(dir: string, exts: string[], out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) listFiles(p, exts, out);
    else if (exts.some((e) => p.endsWith(e))) out.push(p);
  }
  return out;
}

interface Source {
  path: string; // relative to the project root, with forward slashes
  text: string;
}

function load(files: string[]): Source[] {
  return files.map((f) => ({
    path: relative(ROOT, f).split('\\').join('/'),
    text: readFileSync(f, 'utf8'),
  }));
}

/** Removes block and line comments but keeps line breaks (so line numbers stay right). */
function stripComments(text: string): string {
  const noBlock = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  // A line comment starts with // at the start of a line or after a space (so "http://" is left alone).
  return noBlock.replace(/(^|\s)\/\/[^\n]*/g, (m, lead: string) => lead + ' '.repeat(m.length - lead.length));
}

/** Returns "path:line" for every line of `text` where `re` matches. */
function findLines(path: string, text: string, re: RegExp): string[] {
  const hits: string[] = [];
  text.split('\n').forEach((line, i) => {
    if (re.test(line)) hits.push(`${path}:${i + 1}`);
  });
  return hits;
}

const srcCode = load(listFiles(SRC, ['.ts', '.tsx']));
const srcTsx = load(listFiles(SRC, ['.tsx']));
const srcCss = load(listFiles(SRC, ['.css']));
const srcAll = load(listFiles(SRC, ['.ts', '.tsx', '.css', '.json']));

// ---------- 1. no literal 0.5 outside config ----------

const HALF = /(?<![\w.])0\.5(?![\w])/;

describe('guard 1: the literal 0.5 only lives in src/config/config.ts', () => {
  it('scans files', () => {
    expect(srcCode.length).toBeGreaterThan(0);
  });
  it('finds no 0.5 in code outside config', () => {
    const hits = srcCode
      .filter((f) => f.path !== 'src/config/config.ts')
      .flatMap((f) => findLines(f.path, stripComments(f.text), HALF));
    expect(hits).toEqual([]);
  });
  it('self-test: flags a bad sample', () => {
    const bad = ['const x = 2 * ', '0', '.', '5', ';'].join('');
    expect(findLines('sample.ts', bad, HALF)).toHaveLength(1);
    expect(findLines('sample.ts', 'const y = 10.55 + 20.5;', HALF)).toHaveLength(0);
  });
  it('config really defines CHILD_PORTION as that number', () => {
    const config = srcCode.find((f) => f.path === 'src/config/config.ts');
    expect(config?.text).toMatch(/CHILD_PORTION\s*=\s*0\.5/);
  });
});

// ---------- 2 and 3. data JSON is only read by dataSource ----------

const DATA_JSON_REF = /data\/json/;
const DATA_JSON_IMPORT = /(?:from\s*|import\s*\(\s*)['"][^'"]*\b(?:allergens|equipment|ingredients|prices|recipes)\.json['"]/;

describe('guard 2: nothing outside src/data touches the data JSON', () => {
  const outside = srcCode.filter((f) => !f.path.startsWith('src/data/'));
  it('scans files', () => {
    expect(outside.length).toBeGreaterThan(0);
  });
  it('finds no reference to data/json or import of a data .json', () => {
    const hits = outside.flatMap((f) => [
      ...findLines(f.path, f.text, DATA_JSON_REF),
      ...findLines(f.path, f.text, DATA_JSON_IMPORT),
    ]);
    expect(hits).toEqual([]);
  });
  it('self-test: flags bad samples', () => {
    const bad1 = ['import r from "@/data/', 'json/recipes.json";'].join('');
    const bad2 = ['import r from "../x/', 'recipes', '.json";'].join('');
    expect(findLines('s.ts', bad1, DATA_JSON_REF)).toHaveLength(1);
    expect(findLines('s.ts', bad2, DATA_JSON_IMPORT)).toHaveLength(1);
  });
});

describe('guard 3: dataSource.ts is the only importer of the data JSON', () => {
  const JSON_IMPORT = /(?:from\s*|import\s*\(\s*)['"][^'"]*json\/[\w-]+\.json['"]/;
  it('scans files', () => {
    expect(srcCode.length).toBeGreaterThan(0);
  });
  it('only src/data/dataSource.ts imports from json/', () => {
    const importers = srcCode.filter((f) => JSON_IMPORT.test(f.text)).map((f) => f.path);
    expect(importers).toEqual(['src/data/dataSource.ts']);
  });
  it('self-test: flags a bad sample', () => {
    const bad = ['const m = await ', 'import(', "'./json/", "recipes.json');"].join('');
    expect(JSON_IMPORT.test(bad)).toBe(true);
    expect(JSON_IMPORT.test("import x from './other.ts';")).toBe(false);
  });
});

// ---------- 4. screens do not do cost maths ----------

const COST_ALLOWED = new Set(['roundSar', 'roundRowSar', 'calculateRecipeCost']);
const COST_IMPORT = /import\s+(type\s+)?([^;]*?)\s+from\s+['"][^'"]*logic\/cost['"]/g;

/** Returns the value names imported from logic/cost that are not allowed (type imports are always fine). */
function badCostImports(text: string): string[] {
  const bad: string[] = [];
  for (const m of text.matchAll(COST_IMPORT)) {
    if (m[1]) continue; // `import type { ... }`
    const clause = (m[2] ?? '').trim();
    if (!clause.startsWith('{')) {
      bad.push(clause); // default or namespace import
      continue;
    }
    const names = clause.replace(/[{}]/g, '').split(',').map((s) => s.trim()).filter(Boolean);
    for (const n of names) {
      if (n.startsWith('type ')) continue;
      const base = (n.split(/\s+as\s+/)[0] ?? '').trim();
      if (!COST_ALLOWED.has(base)) bad.push(base);
    }
  }
  return bad;
}

describe('guard 4: screens and components use only the allowed cost helpers', () => {
  const ui = srcTsx.filter((f) => f.path.startsWith('src/screens/') || f.path.startsWith('src/components/'));
  const screens = srcTsx.filter((f) => f.path.startsWith('src/screens/'));
  it('scans files', () => {
    expect(ui.length).toBeGreaterThan(0);
    expect(screens.length).toBeGreaterThan(0);
  });
  it('imports nothing but the allowed names from @/logic/cost', () => {
    const hits = ui.flatMap((f) => badCostImports(f.text).map((n) => `${f.path}: ${n}`));
    expect(hits).toEqual([]);
  });
  it('no screen mentions CHILD_PORTION or PANTRY_STAPLES', () => {
    const hits = screens.flatMap((f) => findLines(f.path, stripComments(f.text), /CHILD_PORTION|PANTRY_STAPLES/));
    expect(hits).toEqual([]);
  });
  it('self-test: flags bad samples', () => {
    expect(badCostImports("import { roundSar, isWithinBudget } from '@/logic/cost';")).toEqual(['isWithinBudget']);
    expect(badCostImports("import { roundSar, type RecipeCost } from '@/logic/cost';")).toEqual([]);
    expect(badCostImports("import type { RecipeCost } from '@/logic/cost';")).toEqual([]);
    expect(badCostImports("import * as cost from '@/logic/cost';")).toEqual(['* as cost']);
    const bad = ['const p = ', 'CHILD', '_PORTION;'].join('');
    expect(findLines('s.tsx', bad, /CHILD_PORTION|PANTRY_STAPLES/)).toHaveLength(1);
  });
});

// ---------- 5. forbidden APIs ----------

const FORBIDDEN_PARTS: string[][] = [
  ['dangerously', 'SetInnerHTML'],
  ['ev', 'al('],
  ['new ', 'Function'],
  ['document', '.write'],
  ['inner', 'HTML ='],
  ['local', 'Storage'],
  ['session', 'Storage'],
  ['indexed', 'DB'],
  ['document', '.cookie'],
  ['cons', 'ole.'],
];
const FORBIDDEN = FORBIDDEN_PARTS.map((p) => p.join(''));

function forbiddenIn(path: string, text: string): string[] {
  const code = stripComments(text);
  return FORBIDDEN.flatMap((word) => {
    const hits: string[] = [];
    code.split('\n').forEach((line, i) => {
      if (line.includes(word)) hits.push(`${path}:${i + 1} ${word}`);
    });
    return hits;
  });
}

describe('guard 5: no dangerous or tracking-capable APIs in src', () => {
  it('scans files', () => {
    expect(srcCode.length).toBeGreaterThan(0);
  });
  it('finds none of the forbidden calls', () => {
    expect(srcCode.flatMap((f) => forbiddenIn(f.path, f.text))).toEqual([]);
  });
  it('self-test: flags every forbidden word', () => {
    for (const word of FORBIDDEN) {
      expect(forbiddenIn('s.ts', `const a = ${word};`), word).toHaveLength(1);
    }
    expect(forbiddenIn('s.ts', `// ${FORBIDDEN[9]} in a comment is fine`)).toEqual([]);
  });
});

// ---------- 6. no outside URLs ----------

const URL_RE = /https?:\/\/[^\s'"`)<>]*/g;
const ALLOWED_URL = ['http', '://www.w3.org/2000/svg'].join('');

// The one outside address the app links to (owner-approved WhatsApp sharing), allowed in this one file only.
const SHARE_FILE = 'src/logic/share.ts';
const SHARE_URL = ['http', 's://wa.me/'].join('');

function badUrls(path: string, text: string): string[] {
  const hits: string[] = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(URL_RE)) {
      if (path === SHARE_FILE && m[0] === SHARE_URL) continue;
      if (m[0] !== ALLOWED_URL) hits.push(`${path}:${i + 1} ${m[0]}`);
    }
  });
  return hits;
}

describe('guard 6: no external URLs (only the SVG namespace)', () => {
  const files = [
    ...load(listFiles(SRC, ['.ts', '.tsx', '.css', '.json'])),
    ...load([join(ROOT, 'index.html')]),
    ...load(listFiles(PUBLIC, ['.svg'])),
  ];
  it('scans files', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.some((f) => f.path === 'index.html')).toBe(true);
    expect(files.some((f) => f.path.endsWith('.svg') && f.path.startsWith('public/'))).toBe(true);
  });
  it('finds no http(s) URL except the SVG namespace', () => {
    expect(files.flatMap((f) => badUrls(f.path, f.text))).toEqual([]);
  });
  it('self-test: flags a bad sample and allows the namespace', () => {
    const bad = ['const u = "ht', 'tps://example.com/a";'].join('');
    expect(badUrls('s.ts', bad)).toHaveLength(1);
    expect(badUrls('s.ts', `<svg xmlns="${ALLOWED_URL}">`)).toHaveLength(0);
    expect(badUrls(SHARE_FILE, `const u = '${SHARE_URL}';`)).toHaveLength(0);
    expect(badUrls('s.ts', `const u = '${SHARE_URL}';`)).toHaveLength(1);
    expect(badUrls(SHARE_FILE, `const u = '${SHARE_URL}9660000';`)).toHaveLength(1);
  });
});

// ---------- 7. no supermarket brand names ----------

/** Builds an Arabic word from code points so the word is not written in this file. */
const arabic = (...codes: number[]) => String.fromCharCode(...codes);
const BRANDS: string[] = [
  ['Pan', 'da'].join(''),
  ['Carre', 'four'].join(''),
  ['Lu', 'lu'].join(''),
  ['Tam', 'imi'].join(''),
  ['Dan', 'ube'].join(''),
  ['Oth', 'aim'].join(''),
  ['Ne', 'sto'].join(''),
  ['Wal', 'mart'].join(''),
  ['Tes', 'co'].join(''),
  ['Cost', 'co'].join(''),
  arabic(0x628, 0x646, 0x62f, 0x647), // Panda
  arabic(0x643, 0x627, 0x631, 0x641, 0x648, 0x631), // Carrefour
  arabic(0x644, 0x648, 0x644, 0x648), // Lulu
  arabic(0x627, 0x644, 0x62a, 0x645, 0x64a, 0x645, 0x64a), // Tamimi
  arabic(0x627, 0x644, 0x62f, 0x627, 0x646, 0x648, 0x628), // Danube
  arabic(0x627, 0x644, 0x639, 0x62b, 0x64a, 0x645), // Othaim
];

function brandsIn(path: string, text: string): string[] {
  const lower = text.toLowerCase();
  return BRANDS.filter((b) => {
    const needle = b.toLowerCase();
    if (!/^[a-z]+$/.test(needle)) return lower.includes(needle);
    return new RegExp(`\\b${needle}\\b`).test(lower);
  }).map((b) => `${path}: ${b}`);
}

describe('guard 7: no supermarket brand names', () => {
  const files = [
    ...srcAll,
    ...load(listFiles(PUBLIC, ['.svg', '.txt', '.html', '.json'])),
    ...load([join(ROOT, 'CREDITS.md')]),
  ];
  it('scans files', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.some((f) => f.path.endsWith('recipes.json'))).toBe(true);
    expect(files.some((f) => f.path === 'CREDITS.md')).toBe(true);
  });
  it('finds no brand name', () => {
    expect(files.flatMap((f) => brandsIn(f.path, f.text))).toEqual([]);
  });
  it('self-test: flags every brand, in any letter case', () => {
    for (const b of BRANDS) {
      expect(brandsIn('s.txt', `buy at ${b.toUpperCase()} today`), b).toHaveLength(1);
    }
    expect(brandsIn('s.txt', 'a bamboo plate')).toHaveLength(0);
  });
});

// ---------- 8. header comments ----------

/** True if the file starts with a comment block that contains PURPOSE: */
function hasHeader(text: string): boolean {
  const m = /^\s*\/\*[\s\S]*?\*\//.exec(text);
  return m !== null && m[0].includes('PURPOSE:');
}

describe('guard 8: every source file starts with a header comment with PURPOSE:', () => {
  const files = load(listFiles(SRC, ['.ts', '.tsx', '.css']));
  it('scans files', () => {
    expect(files.length).toBeGreaterThan(0);
  });
  it('has the header in every file', () => {
    expect(files.filter((f) => !hasHeader(f.text)).map((f) => f.path)).toEqual([]);
  });
  it('self-test: flags files without a header', () => {
    expect(hasHeader('import x from "y";\n/* PURPOSE: late */')).toBe(false);
    expect(hasHeader('/* FILE: a */\nconst a = 1;')).toBe(false);
    expect(hasHeader('/**\n * FILE: a\n * PURPOSE: ok\n */\nconst a = 1;')).toBe(true);
  });
});

// ---------- 9. RTL-safe CSS ----------

const PHYSICAL: RegExp[] = [
  /(^|[\s;{])(margin|padding)-(left|right)\s*:/,
  /(^|[\s;{])(left|right)\s*:/,
  /text-align\s*:\s*(left|right)/,
  /(^|[\s;{])float\s*:/,
  /(^|[\s;{])border-(left|right)(-[\w-]+)?\s*:/,
];

/** Lines with a physical (left/right) property, unless the line carries a rtl-ok comment. */
function physicalCss(path: string, text: string): string[] {
  const raw = text.split('\n');
  const stripped = stripComments(text).split('\n');
  const hits: string[] = [];
  stripped.forEach((line, i) => {
    if ((raw[i] ?? '').includes('rtl-ok')) return;
    if (PHYSICAL.some((re) => re.test(line))) hits.push(`${path}:${i + 1} ${line.trim()}`);
  });
  return hits;
}

describe('guard 9: CSS uses logical properties (RTL)', () => {
  it('scans files', () => {
    expect(srcCss.length).toBeGreaterThan(0);
  });
  it('finds no physical property without rtl-ok', () => {
    expect(srcCss.flatMap((f) => physicalCss(f.path, f.text))).toEqual([]);
  });
  it('self-test: flags each physical property and honours rtl-ok', () => {
    const samples = [
      ['margin', '-left: 4px;'],
      ['padding', '-right: 4px;'],
      ['le', 'ft: 0;'],
      ['text-align', ': right;'],
      ['flo', 'at: left;'],
      ['border', '-right: 1px solid red;'],
    ].map((p) => `.a { ${p.join('')} }`);
    for (const s of samples) expect(physicalCss('s.css', s), s).toHaveLength(1);
    const ok = `.a { ${['margin', '-left: 4px;'].join('')} /* rtl-ok: test */ }`;
    expect(physicalCss('s.css', ok)).toHaveLength(0);
    expect(physicalCss('s.css', '.a { margin-inline-start: 4px; inset-inline-start: 0; }')).toHaveLength(0);
    expect(physicalCss('s.css', '/* margin-left: 1px; */')).toHaveLength(0);
  });
});

// ---------- 10. images and icons ----------

const IMG_TAG = /<img\b[^>]*>/g;

/** Names the missing attributes of every <img> tag in a source string. */
function badImgs(path: string, text: string): string[] {
  const hits: string[] = [];
  for (const m of text.matchAll(IMG_TAG)) {
    for (const attr of ['width', 'height', 'alt']) {
      if (!new RegExp(`\\b${attr}\\s*=`).test(m[0])) hits.push(`${path}: <img> missing ${attr}`);
    }
  }
  return hits;
}

const ICON_BAN = [['<', 'img'].join(''), ['ur', 'l('].join(''), ['new ', 'Image'].join('')];

function iconBans(path: string, text: string): string[] {
  const code = stripComments(text);
  return ICON_BAN.filter((w) => code.includes(w)).map((w) => `${path}: ${w}`);
}

describe('guard 10: images carry size and alt; icons never request anything', () => {
  it('scans files', () => {
    expect(srcTsx.length).toBeGreaterThan(0);
  });
  it('every <img> has width, height and alt', () => {
    expect(srcTsx.flatMap((f) => badImgs(f.path, stripComments(f.text)))).toEqual([]);
  });
  it('Icon.tsx and glyphs.tsx have no img, url( or new Image', () => {
    const icons = srcTsx.filter((f) => f.path === 'src/components/Icon.tsx' || f.path === 'src/components/glyphs.tsx');
    expect(icons).toHaveLength(2);
    expect(icons.flatMap((f) => iconBans(f.path, f.text))).toEqual([]);
  });
  it('self-test: flags a bad sample', () => {
    const bad = ['<', 'img src="a.png" />'].join('');
    expect(badImgs('s.tsx', bad)).toHaveLength(3);
    const good = ['<', 'img src="a.png" width={1} height={1} alt="" />'].join('');
    expect(badImgs('s.tsx', good)).toHaveLength(0);
    expect(iconBans('s.tsx', `const a = ${ICON_BAN[2]} ();`)).toHaveLength(1);
    expect(iconBans('s.tsx', `const a = "${ICON_BAN[1]}x)";`)).toHaveLength(1);
  });
});

// ---------- 11. config exports ----------

const CONFIG_NAMES = [
  'CHILD_PORTION', 'PANTRY_STAPLES', 'MAX_PEOPLE', 'MIN_ADULTS', 'DEFAULT_ADULTS', 'DEFAULT_CHILDREN',
  'BUDGET_MIN', 'BUDGET_MAX', 'BUDGET_STEP', 'DEFAULT_BUDGET', 'DEFAULT_LANG',
];

function missingExports(text: string, names: string[]): string[] {
  return names.filter((n) => !new RegExp(`export\\s+const\\s+${n}\\b`).test(text));
}

describe('guard 11: config.ts exports every name from ARCHITECTURE 4.1', () => {
  const config = srcCode.filter((f) => f.path === 'src/config/config.ts');
  it('scans the file', () => {
    expect(config).toHaveLength(1);
  });
  it('exports all names', () => {
    expect(missingExports(config[0]?.text ?? '', CONFIG_NAMES)).toEqual([]);
  });
  it('self-test: flags a missing name', () => {
    expect(missingExports('export const MAX_PEOPLE = 6;', ['MAX_PEOPLE', 'MIN_ADULTS'])).toEqual(['MIN_ADULTS']);
  });
});

// ---------- 12. data-testid contract ----------

// Exact ids from ARCHITECTURE section 7.
const EXACT_IDS = [
  'main', 'screen-heading', 'app-header', 'back-button', 'step-indicator', 'next-button', 'next-hint',
  'start-button',
  'screen-welcome', 'screen-meal', 'screen-people', 'screen-ingredients', 'screen-equipment',
  'screen-allergies', 'screen-budget', 'screen-results', 'screen-recipe',
  'adults', 'children', // the Stepper builds adults-minus, children-value... from these two words
  'people-total', 'people-limit-hint',
  'ingredients-selected-count',
  'allergy-notice',
  'budget-slider', 'budget-minus', 'budget-plus', 'budget-value',
  'results-list', 'results-count', 'card-name', 'card-meals', 'card-cost', 'card-have-everything',
  'prices-updated', 'sample-prices-notice', 'results-empty', 'change-choices-button',
  'recipe-detail', 'have-list', 'buy-list', 'buy-cost', 'buy-total', 'people-used', 'meals-used',
  'equipment-used', 'steps-list', 'recipe-not-found', 'back-to-results-button',
  'data-error', 'reload-button', 'app-error',
];
// Ids with a variable part: only the prefix is a literal.
const PREFIX_IDS = [
  'lang-', 'meal-', 'ingredient-', 'ingredient-group-', 'equipment-', 'allergy-', 'recipe-card-', 'have-item-', 'buy-item-',
];

/** True if the id appears as a whole quoted string (or the start of a template string for prefixes). */
function mentionsId(text: string, id: string, isPrefix: boolean): boolean {
  const end = isPrefix ? '(?:\\$\\{|[\'"`])' : '[\'"`]';
  return new RegExp(`['"\`]${id}${end}`).test(text);
}

describe('guard 12: every data-testid from ARCHITECTURE section 7 exists in src', () => {
  const all = srcCode.map((f) => f.text).join('\n');
  it('scans files', () => {
    expect(srcCode.length).toBeGreaterThan(0);
  });
  it('contains every exact id', () => {
    expect(EXACT_IDS.filter((id) => !mentionsId(all, id, false))).toEqual([]);
  });
  it('contains every templated id prefix', () => {
    expect(PREFIX_IDS.filter((id) => !mentionsId(all, id, true))).toEqual([]);
  });
  it('contains the Stepper id endings (-minus, -plus, -value)', () => {
    for (const ending of ['-minus', '-plus', '-value']) {
      expect(all.includes('`${id}' + ending + '`'), ending).toBe(true);
    }
  });
  it('self-test: flags an id that is not there', () => {
    expect(mentionsId('data-testid="next-button"', 'next-button', false)).toBe(true);
    expect(mentionsId('data-testid="next-button"', 'next-buttons', false)).toBe(false);
    expect(mentionsId('const id = `recipe-card-${x}`;', 'recipe-card-', true)).toBe(true);
    expect(mentionsId('const id = "other";', 'recipe-card-', true)).toBe(false);
  });
});

// ---------- extra: literal t('key') calls exist (companion to the scan in i18n.test.tsx) ----------

const T_CALL = /\bt\(\s*['"]([\w.-]+)['"]/g;

function tKeys(text: string): string[] {
  return [...text.matchAll(T_CALL)].map((m) => m[1] as string);
}

describe('guard extra: the t("literal.key") scan has something to scan', () => {
  it('scans files', () => {
    expect(srcTsx.length).toBeGreaterThan(0);
  });
  it('finds at least one literal t() call in src/**/*.tsx', () => {
    const total = srcTsx.reduce((n, f) => n + tKeys(f.text).length, 0);
    expect(total).toBeGreaterThan(0);
  });
  it('self-test: the pattern finds a call in a sample', () => {
    expect(tKeys("const a = t('welcome.title'); const b = other('x.y');")).toEqual(['welcome.title']);
    expect(tKeys('const a = format(x);')).toEqual([]);
  });
});
