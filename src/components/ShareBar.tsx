/**
 * FILE: src/components/ShareBar.tsx
 * PURPOSE: The bar at the bottom of the results: sends the ticked meals to WhatsApp.
 * USED BY: ResultsScreen, and RecipeDetailScreen for a meal opened from the list of all meals.
 *
 * BEGINNER NOTES
 * - With nothing ticked we show a disabled button; with one or more we show a link. Both have the same size, so the
 *   page does not jump when the first meal is ticked.
 * - The message has its own language: it starts as the screen language and can be changed from the drop-down above the send button.
 * - No cost rules here: each item already carries its cost, and logic/share.ts adds them up.
 */
import { useState } from 'react';
import { LangMenu } from '@/components/LangMenu';
import { useData } from '@/app/DataContext';
import { useWizard } from '@/app/WizardContext';
import { INGREDIENT_CATEGORIES } from '@/data/types';
import { useI18n } from '@/i18n/i18n';
import { MESSAGE_LANGS, messageTranslator, type MessageLang } from '@/i18n/message';
import type { ResultItem } from '@/logic/filter';
import { formatQuantity } from '@/logic/format';
import { roundRowSar } from '@/logic/cost';
import { buildShareText, mergeMissing, whatsappUrl } from '@/logic/share';
import './ShareBar.css';

export function ShareBar({ chosen, samplePrices }: { chosen: ResultItem[]; samplePrices: boolean }) {
  const { t, lang } = useI18n();
  // null = not chosen yet, so the message follows the screen language.
  const [chosenLang, setChosenLang] = useState<MessageLang | null>(null);
  const messageLang = chosenLang ?? lang;
  const { adults, children } = useWizard();
  const data = useData();

  const label = t('share.button', { count: chosen.length });
  let href: string | null = null;

  if (chosen.length > 0 && data.status === 'ready') {
    const m = messageTranslator(messageLang);
    const list = mergeMissing(chosen.map((item) => item.cost));
    // One block per group, in the same order as the ingredients screen. Empty groups are left out.
    const buySections = INGREDIENT_CATEGORIES.map((category) => ({
      heading: m.t(`category.${category}`),
      rows: list.lines.filter((l) => (data.ingredientById.get(l.ingredientId)?.category ?? 'other') === category).map((line) => {
        const ingredient = data.ingredientById.get(line.ingredientId);
        const q = formatQuantity(line.quantity, line.unit);
        const name = ingredient ? m.name('ingredients', ingredient.id, ingredient.name) : line.ingredientId;
        return `${name}: ${q.text} ${m.t(q.unitKey)}`;
        }),
    })).filter((s) => s.rows.length > 0);
    const total = `${roundRowSar(list.totalSAR).toFixed(2)} ${m.t('currency.sar')}`;
    href = whatsappUrl(
      buildShareText({
        title: m.t('share.title'),
        people: m.t('detail.people', { adults, children }),
        // Each meal says what it contains: the person who receives the message may be the one cooking.
        meals: chosen.map((item) => {
          const contains = item.recipe.allergens.map((tag) => {
            const found = data.data.allergenTags.find((a) => a.id === tag);
            return found ? m.name('allergens', found.id, found.name) : tag;
          });
          const name = m.name('recipes', item.recipe.id, item.recipe.name);
          return contains.length > 0 ? `${name}\n   ${m.t('dishes.contains')}: ${contains.join(m.t('dishes.separator'))}` : name;
        }),
        buyHeading: m.t('detail.buy'),
        buySections,
        nothingToBuy: m.t('share.nothing'),
        totalLine: `${m.t('detail.total')}: ${total}`,
        notes: [m.t('notice.allergy'), ...(samplePrices ? [m.t('results.sample_notice')] : [])],
        // The address of this site, without the test seed or the screen part.
        siteUrl: window.location.origin + window.location.pathname,
      }),
    );
  }

  return (
    <div className="share-bar">
      <p className="share-bar__hint" role="status">
        {chosen.length === 0 ? t('share.hint') : ''}
      </p>
      <LangMenu
        opensUp
        menuTestId="share-lang-menu"
        optionTestId={(code) => `share-lang-${code}`}
        caption={t('share.language')}
        value={messageLang}
        options={MESSAGE_LANGS.map((code) => ({ code, label: t(`share.lang.${code}`) }))}
        onChange={setChosenLang}
      />
      {href === null ? (
        <button type="button" className="btn-primary share-bar__button" data-testid="share-button" disabled>
          {label}
        </button>
      ) : (
        <a
          className="btn-primary share-bar__button"
          data-testid="share-button"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {label}
        </a>
      )}
    </div>
  );
}
