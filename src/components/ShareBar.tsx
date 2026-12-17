/**
 * FILE: src/components/ShareBar.tsx
 * PURPOSE: The bar at the bottom of the results: sends the ticked meals to WhatsApp.
 * USED BY: ResultsScreen, and RecipeDetailScreen for a meal opened from the list of all meals.
 *
 * BEGINNER NOTES
 * - With nothing ticked we show a disabled button; with one or more we show a link. Both have the same size, so the
 *   page does not jump when the first meal is ticked.
 * - No cost rules here: each item already carries its cost, and logic/share.ts adds them up.
 */
import { useData } from '@/app/DataContext';
import { useWizard } from '@/app/WizardContext';
import { INGREDIENT_CATEGORIES } from '@/data/types';
import { useI18n } from '@/i18n/i18n';
import type { ResultItem } from '@/logic/filter';
import { formatQuantity } from '@/logic/format';
import { roundRowSar } from '@/logic/cost';
import { buildShareText, mergeMissing, whatsappUrl } from '@/logic/share';
import './ShareBar.css';

export function ShareBar({ chosen, samplePrices }: { chosen: ResultItem[]; samplePrices: boolean }) {
  const { t, pick } = useI18n();
  const { adults, children } = useWizard();
  const data = useData();

  const label = t('share.button', { count: chosen.length });
  let href: string | null = null;

  if (chosen.length > 0 && data.status === 'ready') {
    const list = mergeMissing(chosen.map((item) => item.cost));
    // One block per group, in the same order as the ingredients screen. Empty groups are left out.
    const buySections = INGREDIENT_CATEGORIES.map((category) => ({
      heading: t(`category.${category}`),
      rows: list.lines.filter((l) => (data.ingredientById.get(l.ingredientId)?.category ?? 'other') === category).map((line) => {
        const ingredient = data.ingredientById.get(line.ingredientId);
        const q = formatQuantity(line.quantity, line.unit);
        return `${ingredient ? pick(ingredient.name) : line.ingredientId}: ${q.text} ${t(q.unitKey)}`;
        }),
    })).filter((s) => s.rows.length > 0);
    const total = `${roundRowSar(list.totalSAR).toFixed(2)} ${t('currency.sar')}`;
    href = whatsappUrl(
      buildShareText({
        title: t('share.title'),
        people: t('detail.people', { adults, children }),
        // Each meal says what it contains: the person who receives the message may be the one cooking.
        meals: chosen.map((item) => {
          const contains = item.recipe.allergens.map((tag) => {
            const found = data.data.allergenTags.find((a) => a.id === tag);
            return found ? pick(found.name) : tag;
          });
          const name = pick(item.recipe.name);
          return contains.length > 0 ? `${name}\n   ${t('dishes.contains')}: ${contains.join(t('dishes.separator'))}` : name;
        }),
        buyHeading: t('detail.buy'),
        buySections,
        nothingToBuy: t('share.nothing'),
        totalLine: `${t('detail.total')}: ${total}`,
        notes: [t('notice.allergy'), ...(samplePrices ? [t('results.sample_notice')] : [])],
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
