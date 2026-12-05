/**
 * FILE: src/screens/ResultsScreen.tsx
 * PURPOSE: Screen 8: the list of meals the user can cook and afford, or an empty state with a button back to the budget.
 * USED BY: AppShell (route #/results).
 *
 * BEGINNER NOTES
 * - useResults() gives one of three states: 'loading', 'error' or 'ready'. We check it before showing anything.
 * - On 'error', AppShell already replaces the whole screen with its own error message, so here we render nothing.
 * - There is no Next button on this screen (no `next` prop), so the bottom bar is not drawn.
 * - No cost maths here: the costs come ready-made from the logic folder and are shown through <Money>.
 * - The allergy notice is shown in every ready state, including the empty one.
 */
import { navigate } from '@/app/router';
import { useResults } from '@/app/useResults';
import { useWizard, useWizardDispatch } from '@/app/WizardContext';
import { useI18n } from '@/i18n/i18n';
import { formatDate } from '@/logic/format';
import { AllergyNotice } from '@/components/AllergyNotice';
import { LoadingBlock } from '@/components/LoadingBlock';
import { Num } from '@/components/Num';
import { RecipeCard } from '@/components/RecipeCard';
import { ScreenLayout } from '@/components/ScreenLayout';
import { ShareBar } from '@/components/ShareBar';
import './ResultsScreen.css';

// Same minimum height while loading as the list area uses, so the page does not jump when data arrives.
const LOADING_MIN_HEIGHT_REM = 24;

export function ResultsScreen() {
  const { t, lang, pick } = useI18n();
  const results = useResults();
  const { picked } = useWizard();
  const dispatch = useWizardDispatch();

  // Only meals that are still in the list count: after changing the budget, a hidden meal is not sent.
  const chosen =
    results.status === 'ready'
      ? results.items.map(({ item }) => item).filter((item) => picked.includes(item.recipe.id))
      : [];

  return (
    <ScreenLayout testId="screen-results" title={t('results.title')}>
      {results.status === 'loading' ? <LoadingBlock minHeightRem={LOADING_MIN_HEIGHT_REM} /> : null}
      {results.status === 'ready' && results.items.length > 0 ? (
        <div className="results">
          <p className="results__count" data-testid="results-count">
            <Num value={t('results.count', { count: results.items.length })} />
          </p>
          <ul className="results__list" data-testid="results-list">
            {results.items.map(({ item, haveEverything }) => (
              <li key={item.recipe.id} className="results__item">
                <RecipeCard item={item} haveEverything={haveEverything} />
                {/* The tick box sits under the card, not inside it: a control inside a link is not allowed. */}
                <label className="results__pick">
                  <input
                    type="checkbox"
                    aria-labelledby={`pick-label-${item.recipe.id}`}
                    data-testid={`pick-${item.recipe.id}`}
                    checked={picked.includes(item.recipe.id)}
                    onChange={() => dispatch({ type: 'togglePicked', id: item.recipe.id })}
                  />
                  <span id={`pick-label-${item.recipe.id}`}>
                    {t('share.pick')}
                    <span className="visually-hidden"> {pick(item.recipe.name)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="results__meta" data-testid="prices-updated">
            <Num value={t('results.prices_updated', { date: formatDate(results.pricesLastUpdated, lang) })} />
          </p>
          {results.anyUnreviewedPrices ? (
            <p className="results__meta" data-testid="sample-prices-notice">
              {t('results.sample_notice')}
            </p>
          ) : null}
          <AllergyNotice />
          <ShareBar chosen={chosen} samplePrices={results.anyUnreviewedPrices} />
        </div>
      ) : null}
      {results.status === 'ready' && results.items.length === 0 ? (
        <div className="results">
          <div className="results__empty" data-testid="results-empty">
            <h2 className="results__empty-title">{t('results.empty_title')}</h2>
            <p className="results__empty-text">{t('results.empty_text')}</p>
            <button
              type="button"
              className="btn-primary results__change"
              data-testid="change-choices-button"
              onClick={() => navigate({ name: 'budget' })}
            >
              {t('results.change_choices')}
            </button>
          </div>
          <AllergyNotice />
        </div>
      ) : null}
    </ScreenLayout>
  );
}
