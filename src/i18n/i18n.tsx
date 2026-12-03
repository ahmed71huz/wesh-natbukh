/**
 * FILE: src/i18n/i18n.tsx
 * PURPOSE: Language provider and hook. `t` looks up a key in translations.json and fills {placeholders};
 *          `pick` chooses the current side of a LocalizedText from the data JSON.
 * USED BY: AppShell, screens, shared components (via `useI18n`).
 * NOTE: This provider never touches `document` (AppShell sets lang, dir and title).
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import translations from './translations.json';
import type { Lang, LocalizedText } from '@/data/types';

export type TranslationKey = keyof typeof translations;

export interface I18nValue {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  pick: (text: LocalizedText) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

const dictionary = translations as Record<string, LocalizedText>;

/** Replaces each {name} with vars[name]; an unknown placeholder is left as written. */
function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
  );
}

export function I18nProvider(props: { lang: Lang; children: ReactNode }) {
  const { lang, children } = props;
  const value = useMemo<I18nValue>(
    () => ({
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      t: (key, vars) => {
        const entry = dictionary[key];
        // A missing key returns the key itself so the UI never crashes.
        return entry ? fill(entry[lang], vars) : key;
      },
      pick: (text) => text[lang],
    }),
    [lang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
