/**
 * FILE: tests/unit/icons.test.ts
 * PURPOSE: Checks the original SVG glyphs, the emoji audit, the allowlist, CREDITS.md and the public/ folder (T-16).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GLYPHS } from '../../src/components/glyphs';
import { SVG_GLYPH_NAMES } from '../../src/data/glyphNames';
import { audit, collectIcons } from '../../scripts/emoji-audit';

const root = new URL('../../', import.meta.url);
const readJson = (name: string): unknown => JSON.parse(readFileSync(new URL(`src/data/json/${name}.json`, root), 'utf8'));
const sources = {
  recipe: readJson('recipes'),
  ingredient: readJson('ingredients'),
  equipment: readJson('equipment'),
  allergen: readJson('allergens'),
};
const uses = collectIcons(sources);
const allow = JSON.parse(readFileSync(new URL('scripts/emoji-allowlist.json', root), 'utf8')) as { emoji: string[] };

/** True when the file list holds only the two allowed public files. */
function publicIsClean(files: string[]): boolean {
  return files.slice().sort().join(',') === 'favicon.svg,robots.txt';
}

describe('SVG glyphs', () => {
  const svgNames = uses.filter((u) => u.value.startsWith('svg:')).map((u) => u.value.slice(4));

  it('every svg:<name> in the data exists in SVG_GLYPH_NAMES and GLYPHS', () => {
    expect(svgNames.length).toBeGreaterThan(0);
    for (const n of svgNames) {
      expect(SVG_GLYPH_NAMES).toContain(n);
      expect(Object.keys(GLYPHS)).toContain(n);
    }
    expect(SVG_GLYPH_NAMES).not.toContain('not-a-real-glyph'); // negative self-test
  });

  it('GLYPHS keys equal SVG_GLYPH_NAMES as sets', () => {
    expect(new Set(Object.keys(GLYPHS))).toEqual(new Set(SVG_GLYPH_NAMES));
    expect(SVG_GLYPH_NAMES.length).toBeGreaterThanOrEqual(5);
  });

  for (const name of Object.keys(GLYPHS)) {
    it(`glyph "${name}" renders safe, small markup`, () => {
      const Glyph = GLYPHS[name];
      if (!Glyph) throw new Error('missing glyph');
      const html = renderToStaticMarkup(createElement(Glyph, { size: 40 }));
      expect(html.startsWith('<svg')).toBe(true);
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('viewBox="0 0 48 48"');
      for (const bad of ['<script', '<image', '<foreignObject', 'href', 'url(', 'http']) {
        expect(html.toLowerCase()).not.toContain(bad.toLowerCase());
      }
      expect(html.length).toBeLessThan(6 * 1024);
    });
  }
});

describe('emoji audit', () => {
  it('finds values and every non-svg icon is in the allowlist', () => {
    expect(uses.length).toBeGreaterThan(0);
    expect(audit(uses, allow.emoji).rejected).toEqual([]);
  });

  it('flags an emoji that is not in the list (negative self-test)', () => {
    const fake = String.fromCodePoint(0x1fae0); // melting face, Emoji 14.0, built at runtime
    const result = audit([{ value: fake, usedBy: ['recipe:x'] }], allow.emoji);
    expect(result.rejected).toHaveLength(1);
  });

  it('treats the optional emoji marker U+FE0F as the same emoji', () => {
    const result = audit([{ value: '\u{1F336}', usedBy: ['x'] }], ['\u{1F336}️']);
    expect(result.rejected).toEqual([]);
  });
});

describe('CREDITS.md and public/', () => {
  const credits = readFileSync(new URL('CREDITS.md', root), 'utf8');

  it('has the five required headings', () => {
    for (const h of ['No third-party assets are bundled', 'Emoji', 'Own work', 'Fonts', 'No supermarket names or logos']) {
      expect(credits).toMatch(new RegExp(`^## ${h}$`, 'm'));
    }
  });

  it('does not mention twemoji or CC-BY', () => {
    expect(credits).not.toMatch(/twemoji/i);
    expect(credits).not.toMatch(/cc-by/i);
  });

  it('public/ holds only favicon.svg and robots.txt', () => {
    expect(publicIsClean(readdirSync(new URL('public/', root)))).toBe(true);
    expect(publicIsClean(['favicon.svg', 'robots.txt', 'logo.png'])).toBe(false); // negative self-test
  });
});

describe('icon values never hold a file or URL', () => {
  it('no icon contains /, .svg, http or a backslash', () => {
    for (const u of uses) {
      expect(u.value).not.toMatch(/\/|\.svg|http|\\/i);
    }
  });
});
