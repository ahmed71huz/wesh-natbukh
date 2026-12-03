/**
 * FILE: src/components/LoadingBlock.tsx
 * PURPOSE: A placeholder with a reserved height shown while data loads, so the page does not jump when content arrives.
 * USED BY: Ingredients, Equipment, Allergies, Results and Recipe screens (while data status is 'loading').
 *
 * BEGINNER NOTE: role="status" makes screen readers announce the text politely.
 */
import type { CSSProperties } from 'react';
import { useI18n } from '@/i18n/i18n';

export function LoadingBlock({ minHeightRem = 12 }: { minHeightRem?: number }) {
  const { t } = useI18n();
  // The height travels as a CSS custom property read by .loading-block in base.css.
  const style = { '--loading-min-h': `${minHeightRem}rem` } as CSSProperties;
  return (
    <div className="loading-block" role="status" style={style}>
      {t('common.loading')}
    </div>
  );
}
