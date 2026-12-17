// @vitest-environment jsdom
/**
 * FILE: tests/unit/i18n.test.tsx
 * PURPOSE: Dictionary integrity, provider behaviour and a scan that every literal t('key') in src exists.
 * USED BY: `npm run test`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import translations from '@/i18n/translations.json';
import { I18nProvider, useI18n } from '@/i18n/i18n';
import type { Lang } from '@/data/types';

const dict = translations as Record<string, { ar: string; en: string }>;
const keys = Object.keys(dict);
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

function setup(lang: Lang) {
  const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider lang={lang}>{children}</I18nProvider>;
  return renderHook(() => useI18n(), { wrapper }).result.current;
}

/** Returns the literal keys used in `t('...')` calls in a source string. */
function findTKeys(source: string): string[] {
  return [...source.matchAll(/\bt\(\s*['"]([\w.-]+)['"]/g)].map((m) => m[1] as string);
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

describe('dictionary', () => {
  it('has non-empty ar and en for every key', () => {
    expect(keys.length).toBeGreaterThan(80);
    for (const k of keys) {
      expect(dict[k]?.ar.trim().length, k).toBeGreaterThan(0);
      expect(dict[k]?.en.trim().length, k).toBeGreaterThan(0);
    }
  });
  it('uses the same placeholders in both languages', () => {
    for (const k of keys) expect(placeholders(dict[k]!.ar), k).toEqual(placeholders(dict[k]!.en));
  });
  it('has no tatweel in Arabic values', () => {
    for (const k of keys) expect(dict[k]!.ar.includes('ـ'), k).toBe(false);
  });
  it('has no Arabic-Indic digits in Arabic values', () => {
    for (const k of keys) expect(/[٠-٩۰-۹]/.test(dict[k]!.ar), k).toBe(false);
  });
  it('keeps language button labels identical in both languages', () => {
    expect(dict['lang.button.ar']).toEqual({ ar: 'العربية', en: 'العربية', fil: 'العربية' });
    expect(dict['lang.button.en']).toEqual({ ar: 'English', en: 'English', fil: 'English' });
  });
  it('tells the user to check the product label', () => {
    expect(dict['notice.allergy']!.en).toBe('Always check the product label if you have an allergy.');
    expect(dict['notice.allergy']!.ar).toContain('ملصق المنتج');
  });
});

describe('provider and hook', () => {
  it('fills placeholders in both languages', () => {
    expect(setup('en').t('people.total', { count: 3 })).toBe('Total people: 3');
    expect(setup('ar').t('people.total', { count: 3 })).toBe('عدد الأشخاص: 3');
  });
  it('pick returns the current side', () => {
    const text = { ar: 'مرحبا', en: 'Hello' };
    expect(setup('ar').pick(text)).toBe('مرحبا');
    expect(setup('en').pick(text)).toBe('Hello');
  });
  it('dir is rtl for ar and ltr for en', () => {
    expect(setup('ar').dir).toBe('rtl');
    expect(setup('en').dir).toBe('ltr');
  });
  it('returns the key itself for a missing key', () => {
    const { t } = setup('en');
    expect((t as (k: string) => string)('no.such.key')).toBe('no.such.key');
  });
  it('throws a clear error outside the provider', () => {
    expect(() => renderHook(() => useI18n())).toThrow(/I18nProvider/);
  });
  it('does not set document attributes', () => {
    document.documentElement.removeAttribute('dir');
    setup('en');
    expect(document.documentElement.hasAttribute('dir')).toBe(false);
  });
});

describe('t() key scan', () => {
  it('flags an unknown key in a sample string (negative self-test)', () => {
    const found = findTKeys(`t('welcome.start') + t("totally.unknown.key")`);
    expect(found).toEqual(['welcome.start', 'totally.unknown.key']);
    expect(found.filter((k) => !(k in dict))).toEqual(['totally.unknown.key']);
  });
  it('finds every literal key used in src/**/*.tsx in the dictionary', () => {
    const used = walk('src').flatMap((f) => findTKeys(readFileSync(f, 'utf8')));
    // Other tasks add t() calls later; the scan then covers them.
    for (const k of used) expect(k in dict, k).toBe(true);
  });
});
