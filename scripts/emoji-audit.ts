/**
 * FILE: scripts/emoji-audit.ts
 * PURPOSE: Lists every distinct `icon` value in the data files and fails (exit 1) when an emoji is not in
 *          scripts/emoji-allowlist.json (Unicode Emoji 12.0 or older, so old phones and kiosks can draw it).
 *          Values written as "svg:<name>" are skipped here (validate-data checks them).
 * USED BY: `npm run icons:audit` and tests/unit/icons.test.ts.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export interface IconUse {
  value: string;
  /** Where it is used, for example "recipe:lamb-kabsa". */
  usedBy: string[];
}

export interface AuditResult {
  /** Every distinct icon value with its users (svg: values included). */
  uses: IconUse[];
  /** Distinct non-svg values that are NOT in the allowlist. */
  rejected: IconUse[];
}

const DATA_DIR = new URL('../src/data/json/', import.meta.url);
const ALLOWLIST_URL = new URL('./emoji-allowlist.json', import.meta.url);
const FILES: ReadonlyArray<readonly [string, string]> = [
  ['recipes.json', 'recipe'],
  ['ingredients.json', 'ingredient'],
  ['equipment.json', 'equipment'],
  ['allergens.json', 'allergen'],
];

// U+FE0F ("show as emoji") is optional, so a pepper with and without it counts as the same emoji.
function normalize(value: string): string {
  return value.replaceAll('️', '');
}

/** Reads the `icon` of every entry in parsed JSON arrays. `sources` maps a label (e.g. "recipe") to the parsed array. */
export function collectIcons(sources: Record<string, unknown>): IconUse[] {
  const map = new Map<string, string[]>();
  for (const [label, list] of Object.entries(sources)) {
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (typeof entry !== 'object' || entry === null) continue;
      const rec = entry as Record<string, unknown>;
      const icon = typeof rec.icon === 'string' ? rec.icon : '';
      const id = typeof rec.id === 'string' ? rec.id : '?';
      const users = map.get(icon) ?? [];
      users.push(`${label}:${id}`);
      map.set(icon, users);
    }
  }
  return [...map.entries()].map(([value, usedBy]) => ({ value, usedBy }));
}

/** Pure check: which non-svg values are missing from the allowlist? */
export function audit(uses: IconUse[], allowlist: readonly string[]): AuditResult {
  const allowed = new Set(allowlist.map(normalize));
  const rejected = uses.filter((u) => !u.value.startsWith('svg:') && !allowed.has(normalize(u.value)));
  return { uses, rejected };
}

/** "🍚" becomes "U+1F35A". */
export function codePoints(value: string): string {
  return [...value].map((ch) => 'U+' + (ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')).join(' ');
}

function readJson(url: URL): unknown {
  return JSON.parse(readFileSync(url, 'utf8')) as unknown;
}

function main(): void {
  const sources: Record<string, unknown> = {};
  for (const [file, label] of FILES) sources[label] = readJson(new URL(file, DATA_DIR));
  const allow = readJson(ALLOWLIST_URL) as { unicodeEmojiMax?: string; emoji?: unknown };
  if (!Array.isArray(allow.emoji) || !allow.emoji.every((e) => typeof e === 'string')) {
    console.error('emoji-allowlist.json is invalid: "emoji" must be an array of strings.');
    process.exit(1);
  }
  const result = audit(collectIcons(sources), allow.emoji as string[]);
  const bad = new Set(result.rejected.map((r) => r.value));

  console.log(`Icon audit (allowlist: Unicode Emoji ${allow.unicodeEmojiMax ?? '?'} or older)`);
  console.log('value | code points | count | status | used by');
  for (const u of result.uses) {
    const status = u.value.startsWith('svg:') ? 'svg' : bad.has(u.value) ? 'NOT ALLOWED' : 'ok';
    console.log(`${u.value || '(empty)'} | ${codePoints(u.value)} | ${u.usedBy.length} | ${status} | ${u.usedBy.join(', ')}`);
  }
  console.log(`${result.uses.length} distinct icon values, ${result.rejected.length} not allowed.`);
  if (result.rejected.length > 0) {
    console.error('FAIL: add an emoji to scripts/emoji-allowlist.json only if it is Unicode Emoji 12.0 or older; otherwise change the data icon.');
    process.exit(1);
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
