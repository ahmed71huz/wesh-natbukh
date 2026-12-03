/**
 * FILE: src/components/RecipeCard.tsx
 * PURPOSE: One card in the results list: icon, recipe name, meal types, and the approximate cost of what is still to buy.
 * USED BY: ResultsScreen.
 *
 * BEGINNER NOTES
 * - The whole card is a link (<a>) to the recipe screen, so the full card is one big tap target.
 * - The cost shown is the UNROUNDED number from the cost rules; the <Money> component rounds it for display only.
 *   The exact number is also written in the `data-cost` attribute so tests can check it.
 * - `haveEverything` arrives as a prop, already worked out by useResults (which uses the cost rules). This card
 *   does no cost checks of its own; it only shows the badge when the prop is true.
 * - React.memo skips re-rendering a card whose props did not change.
 */
import { memo } from 'react';
import { Link } from '@/app/router';
import { useI18n } from '@/i18n/i18n';
import type { ResultItem } from '@/logic/filter';
import { Icon } from './Icon';
import { Money } from './Money';
import './RecipeCard.css';

function RecipeCardBase({ item, haveEverything }: { item: ResultItem; haveEverything: boolean }) {
  const { t, pick } = useI18n();
  const { recipe, cost } = item;
  const meals = recipe.mealTypes.map((m) => t(`meal.${m}`)).join(' · ');

  return (
    <Link to={{ name: 'recipe', id: recipe.id }} className="recipe-card" testId={`recipe-card-${recipe.id}`}>
      <Icon name={recipe.icon} size={56} />
      <span className="recipe-card__body">
        <span className="recipe-card__name" data-testid="card-name">
          {pick(recipe.name)}
        </span>
        <span className="recipe-card__meals" data-testid="card-meals">
          {meals}
        </span>
        <span className="recipe-card__cost-line">
          <span className="recipe-card__cost-label">{t('results.approx_cost')}</span>
          <span className="recipe-card__cost" data-testid="card-cost" data-cost={cost.missingCostSAR}>
            <Money value={cost.missingCostSAR} precision="whole" />
          </span>
        </span>
        {/* The badge line is always in the DOM so every card has the same height. */}
        <span className="recipe-card__badge" data-testid={haveEverything ? 'card-have-everything' : undefined}>
          {haveEverything ? t('results.have_everything') : ''}
        </span>
      </span>
    </Link>
  );
}

export const RecipeCard = memo(RecipeCardBase);
