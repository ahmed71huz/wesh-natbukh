/**
 * FILE: src/app/useResults.ts
 * PURPOSE: A hook that gives the Results screen its list: the recipes that match the user's choices, each with its cost.
 * USED BY: ResultsScreen.
 *
 * BEGINNER NOTES
 * - A "hook" is a function whose name starts with `use`. It can read the wizard choices and the loaded data.
 * - This file does NO cost arithmetic of its own. It hands the choices to findMatchingRecipes (logic/filter.ts),
 *   which uses the cost rules in logic/cost.ts, and asks isWithinBudget (also logic/cost.ts) for each card's
 *   haveEverything flag, so the card component needs no cost rules.
 * - useMemo remembers the last answer and recomputes only when one of the listed inputs changes, so a re-render
 *   that changes nothing does not redo the work.
 * - Hooks must always run in the same order, so the useMemo calls are NOT inside an `if`. Inside them we check
 *   whether the data is ready.
 */
import { useMemo } from 'react';
import { useData } from '@/app/DataContext';
import { useWizard } from '@/app/WizardContext';
import { useI18n } from '@/i18n/i18n';
import { isWithinBudget } from '@/logic/cost';
import { findMatchingRecipes, type ResultItem } from '@/logic/filter';
import { hasUnreviewedPrices } from '@/logic/prices';

/** A result plus a ready-made flag: true when nothing is left to buy (missing cost is zero). */
export type ResultCardItem = { item: ResultItem; haveEverything: boolean };

export type ResultsState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; items: ResultCardItem[]; anyUnreviewedPrices: boolean; pricesLastUpdated: string };

export function useResults(): ResultsState {
  const dataState = useData();
  const { mealTypes, adults, children, onHand, equipment, excludedTags, budget } = useWizard();
  const { lang } = useI18n();

  // Only the 'ready' state has data; for the other states we keep null and report the status below.
  const data = dataState.status === 'ready' ? dataState.data : null;

  const items = useMemo(() => {
    if (data === null) return null;
    const filters = { mealTypes, adults, children, onHand, equipment, excludedTags, budget };
    // isWithinBudget(cost, 0) is the cost rule for "is it zero, allowing for tiny float noise?".
    return findMatchingRecipes(data.recipes, data.prices, filters, lang).map((item) => ({
      item,
      haveEverything: isWithinBudget(item.cost.missingCostSAR, 0),
    }));
  }, [data, mealTypes, adults, children, onHand, equipment, excludedTags, budget, lang]);

  const anyUnreviewedPrices = useMemo(() => (data === null ? false : hasUnreviewedPrices(data.prices)), [data]);

  if (data === null || items === null) {
    return { status: dataState.status === 'error' ? 'error' : 'loading' };
  }
  return { status: 'ready', items, anyUnreviewedPrices, pricesLastUpdated: data.pricesLastUpdated };
}
