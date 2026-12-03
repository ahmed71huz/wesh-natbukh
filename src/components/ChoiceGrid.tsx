/**
 * FILE: src/components/ChoiceGrid.tsx
 * PURPOSE: A grid that lays out ChoiceButtons in 2, 3 or 4 equal columns.
 * USED BY: MealScreen, IngredientsScreen, EquipmentScreen, AllergiesScreen.
 *
 * BEGINNER NOTE: `role="group"` plus `aria-labelledby` lets a screen reader announce
 * "<group name>, group" when focus enters the grid. `labelledBy` is the id of the heading that names it.
 */
import type { ReactNode } from 'react';
import './ChoiceGrid.css';

export interface ChoiceGridProps {
  columns?: 2 | 3 | 4;
  labelledBy?: string;
  children: ReactNode;
}

export function ChoiceGrid({ columns = 2, labelledBy, children }: ChoiceGridProps) {
  return (
    <div role="group" aria-labelledby={labelledBy} className={`choice-grid choice-grid--${columns}`}>
      {children}
    </div>
  );
}
