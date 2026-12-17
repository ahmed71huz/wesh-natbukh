/**
 * FILE: src/i18n/message.ts
 * PURPOSE: The language of the WhatsApp message, which may differ from the language of the screen.
 * USED BY: components/ShareBar.tsx.
 *
 * BEGINNER NOTES
 * - The whole site exists in Arabic, English and Filipino.
 * - Hindi exists ONLY for the message (for the grocer), so its few texts live in their own file, message-hi.json.
 */
import type { Lang, LocalizedText } from '@/data/types';
import { fill } from './fill';
import hi from './message-hi.json';
import translations from './translations.json';
import type { TranslationKey } from './i18n';

export const MESSAGE_LANGS = ['ar', 'en', 'fil', 'hi'] as const;
export type MessageLang = Lang | 'hi';

const dictionary = translations as Record<string, LocalizedText>;
const hiUi = hi.ui as Record<string, string>;

/** `t` translates a UI text, `name` translates a data name. A missing translation falls back to English. */
export function messageTranslator(lang: MessageLang) {
  return {
    t(key: TranslationKey, vars?: Record<string, string | number>): string {
      const entry = dictionary[key];
      const text = lang === 'hi' ? (hiUi[key] ?? entry?.en) : (entry?.[lang] ?? entry?.en);
      return text === undefined ? key : fill(text, vars);
    },
    name(kind: 'recipes' | 'ingredients' | 'allergens', id: string, text: LocalizedText): string {
      if (lang === 'hi') return (hi[kind] as Record<string, string>)[id] ?? text.en;
      return text[lang] ?? text.en;
    },
  };
}
