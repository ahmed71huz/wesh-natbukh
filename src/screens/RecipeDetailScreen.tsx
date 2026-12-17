/**
 * FILE: src/screens/RecipeDetailScreen.tsx
 * PURPOSE: Shows one recipe: what you already have, what you still need to buy (with an approximate price per item
 *          and a total), the equipment, and the steps.
 * USED BY: AppShell via App.tsx (route #/recipe/<id>).
 *
 * BEGINNER NOTES
 * - The recipe id comes from the address (#/recipe/<id>); useRoute() gives us the current route.
 * - NO money maths here. calculateRecipeCost (src/logic/cost.ts) returns one "line" per ingredient with a status:
 *   'have' (you own it), 'staple' (salt, pepper, oil, water: always at home, never priced) or 'buy'.
 *   We only split the lines into lists and show them. The total is `missingCostSAR` from the same function.
 * - Quantities go through formatQuantity (so 0.6 kg shows as "600 g") and prices through <Money precision="row">.
 * - This screen has no "Next" bar. The back button in the header returns to the results.
 * - AppShell shows its own error screen when the data fails to load, so this file only handles loading and ready.
 */
import { useMemo } from 'react';
import { useData } from '@/app/DataContext';
import { useWizard } from '@/app/WizardContext';
import { navigate, useRoute } from '@/app/router';
import { useI18n } from '@/i18n/i18n';
import { calculateRecipeCost, type CostLine, type RecipeCost } from '@/logic/cost';
import { formatQuantity } from '@/logic/format';
import { ScreenLayout } from '@/components/ScreenLayout';
import { LoadingBlock } from '@/components/LoadingBlock';
import { AllergyNotice } from '@/components/AllergyNotice';
import { Icon } from '@/components/Icon';
import { Money } from '@/components/Money';
import { Num } from '@/components/Num';
import { DishExtras } from '@/components/DishExtras';
import { ShareBar } from '@/components/ShareBar';
import { hasUnreviewedPrices } from '@/logic/prices';
import { excludedIn } from '@/logic/filter';
import './RecipeDetailScreen.css';

export function RecipeDetailScreen() {
  const { t, pick, lang } = useI18n();
  const wizard = useWizard();
  const data = useData();
  const route = useRoute();
  const id = route.name === 'recipe' || route.name === 'dish' ? route.id : '';
  // 'dish' = opened from the list of all meals: we know nothing about the kitchen, so everything is to be bought.
  const direct = route.name === 'dish';

  const recipe = data.status === 'ready' ? data.data.recipes.find((r) => r.id === id) : undefined;

  // Calculate once per change of recipe or choices. If a price were missing the function throws; we then treat the
  // recipe as unavailable instead of crashing the page.
  const cost: RecipeCost | null = useMemo(() => {
    if (data.status !== 'ready' || !recipe) return null;
    try {
      return calculateRecipeCost(recipe, {
        adults: wizard.adults,
        children: wizard.children,
        onHand: new Set(direct ? [] : wizard.onHand),
        prices: data.data.prices,
      });
    } catch {
      return null;
    }
  }, [data, recipe, direct, wizard.adults, wizard.children, wizard.onHand]);

  if (data.status !== 'ready') {
    // 'loading' (the 'error' case is replaced by AppShell before this screen is shown).
    return (
      <ScreenLayout testId="screen-recipe" title={t('common.loading')}>
        <LoadingBlock minHeightRem={20} />
      </ScreenLayout>
    );
  }

  if (!recipe || !cost) {
    return (
      <ScreenLayout testId="screen-recipe" title={t('detail.not_found')}>
        <div className="recipe-detail__missing" data-testid="recipe-not-found">
          <button
            type="button"
            className="btn-primary recipe-detail__back"
            data-testid="back-to-results-button"
            onClick={() => navigate({ name: direct ? 'dishes' : 'results' }, { replace: true })}
          >
            {t(direct ? 'dishes.back' : 'detail.back_to_results')}
          </button>
        </div>
      </ScreenLayout>
    );
  }

  const ingredientById = data.ingredientById;
  const nameOf = (ingredientId: string): string => {
    const ing = ingredientById.get(ingredientId);
    return ing ? pick(ing.name) : ingredientId;
  };
  const iconOf = (ingredientId: string): string => ingredientById.get(ingredientId)?.icon ?? '';
  const allergenName = (tag: string): string => {
    const found = data.data.allergenTags.find((a) => a.id === tag);
    return found ? pick(found.name) : tag;
  };

  // Quantity text such as "600 g" (the number is isolated for right-to-left).
  const quantityText = (line: CostLine) => {
    if (line.quantity === null || line.unit === null) return null;
    const q = formatQuantity(line.quantity, line.unit);
    return (
      <span className="recipe-detail__qty">
        <Num value={q.text} /> {t(q.unitKey)}
      </span>
    );
  };

  const haveLines = cost.lines.filter((l) => l.status === 'have' || l.status === 'staple');
  const buyLines = cost.lines.filter((l) => l.status === 'buy');
  const steps = recipe.steps[lang] ?? recipe.steps.en;
  const equipmentNames = recipe.equipment.map((eid) => {
    const eq = data.data.equipment.find((e) => e.id === eid);
    return eq ? pick(eq.name) : eid;
  });

  return (
    <ScreenLayout testId="screen-recipe" title={pick(recipe.name)}>
      <div className="recipe-detail" data-testid="recipe-detail">
        {direct ? (
          <DishExtras
            allergenNames={recipe.allergens.map(allergenName)}
            excludedNames={excludedIn(recipe.allergens, wizard.excludedTags).map(allergenName)}
          />
        ) : null}
        <div className="recipe-detail__facts">
          {/* In direct mode the steppers above already show the numbers. */}
          {direct ? null : (
          <p className="recipe-detail__fact" data-testid="people-used">
            {t('detail.people', { adults: wizard.adults, children: wizard.children })}
          </p>
          )}
          <p className="recipe-detail__fact" data-testid="meals-used">
            {t('detail.meal_types')}: {recipe.mealTypes.map((m) => t(`meal.${m}`)).join(' / ')}
          </p>
        </div>

        <section className="recipe-detail__section" aria-labelledby="detail-buy-heading">
          <h2 id="detail-buy-heading" className="recipe-detail__heading">{t('detail.buy')}</h2>
          {buyLines.length === 0 ? (
            <p className="recipe-detail__empty">{t('detail.nothing_to_buy')}</p>
          ) : (
            <ul className="recipe-detail__list" data-testid="buy-list">
              {buyLines.map((line) => (
                <li key={line.ingredientId} className="recipe-detail__row" data-testid={`buy-item-${line.ingredientId}`}>
                  <Icon name={iconOf(line.ingredientId)} size={32} />
                  <span className="recipe-detail__name">{nameOf(line.ingredientId)}</span>
                  {quantityText(line)}
                  <span className="recipe-detail__cost" data-testid="buy-cost" data-cost={line.costSAR}>
                    <Money value={line.costSAR} precision="row" />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="recipe-detail__total" data-testid="buy-total" data-cost={cost.missingCostSAR}>
            <span>{t('detail.total')}</span>
            <strong><Money value={cost.missingCostSAR} precision="row" /></strong>
          </p>
        </section>

        <section className="recipe-detail__section" aria-labelledby="detail-have-heading">
          <h2 id="detail-have-heading" className="recipe-detail__heading">{t('detail.have')}</h2>
          {haveLines.length === 0 ? (
            <p className="recipe-detail__empty">{t('detail.nothing_have')}</p>
          ) : (
            <ul className="recipe-detail__list" data-testid="have-list">
              {haveLines.map((line) => (
                <li key={line.ingredientId} className="recipe-detail__row" data-testid={`have-item-${line.ingredientId}`}>
                  <Icon name={iconOf(line.ingredientId)} size={32} />
                  <span className="recipe-detail__name">{nameOf(line.ingredientId)}</span>
                  {line.status === 'staple' ? (
                    <span className="recipe-detail__badge">{t('detail.at_home')}</span>
                  ) : (
                    quantityText(line)
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="recipe-detail__section" aria-labelledby="detail-equipment-heading">
          <h2 id="detail-equipment-heading" className="recipe-detail__heading">{t('detail.equipment')}</h2>
          <p className="recipe-detail__fact" data-testid="equipment-used">
            {equipmentNames.length === 0 ? t('detail.equipment_none') : equipmentNames.join(' / ')}
          </p>
        </section>

        <section className="recipe-detail__section" aria-labelledby="detail-steps-heading">
          <h2 id="detail-steps-heading" className="recipe-detail__heading">{t('detail.steps')}</h2>
          <ol className="recipe-detail__steps" data-testid="steps-list">
            {steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>

        {direct && hasUnreviewedPrices(data.data.prices) ? (
          <p className="recipe-detail__fact" data-testid="sample-prices-notice">
            {t('results.sample_notice')}
          </p>
        ) : null}

        <AllergyNotice />
        {direct ? <ShareBar chosen={[{ recipe, cost }]} samplePrices={hasUnreviewedPrices(data.data.prices)} /> : null}
      </div>
    </ScreenLayout>
  );
}
