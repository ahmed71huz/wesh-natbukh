/**
 * FILE: src/components/Money.tsx
 * PURPOSE: Shows a price in riyals, e.g. "5 SAR" (whole) or "4.80 SAR" (row), with the number isolated for RTL.
 * USED BY: RecipeCard, RecipeDetailScreen, BudgetScreen.
 *
 * BEGINNER NOTES
 * - 'whole' is for cards (4.8 -> 5); 'row' is for detail rows (always 2 decimals, 4.8 -> 4.80).
 * - The rounding itself lives in logic/cost.ts; this component only formats the result. `toFixed(2)` pads
 *   the zeros so a price never shows as "4.8".
 * - The currency word comes from the language dictionary (ر.س in Arabic, SAR in English).
 */
import { roundRowSar, roundSar } from '@/logic/cost';
import { useI18n } from '@/i18n/i18n';
import { Num } from './Num';

export interface MoneyProps {
  value: number;
  precision?: 'whole' | 'row';
}

export function Money({ value, precision = 'whole' }: MoneyProps) {
  const { t } = useI18n();
  const text = precision === 'row' ? roundRowSar(value).toFixed(2) : String(roundSar(value));
  return (
    <span>
      <Num value={text} /> {t('currency.sar')}
    </span>
  );
}
