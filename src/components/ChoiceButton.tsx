/**
 * FILE: src/components/ChoiceButton.tsx
 * PURPOSE: A big tappable toggle card (icon + label) used for meals, ingredients, equipment and allergies.
 * USED BY: MealScreen, IngredientsScreen, EquipmentScreen, AllergiesScreen.
 *
 * BEGINNER NOTES
 * - It is a real <button>, so keyboard (Tab, Enter, Space) and screen readers work with no extra code.
 * - `aria-pressed` tells assistive technology "this is a toggle and it is currently on/off".
 * - React.memo: React skips re-rendering this button when its props are unchanged. With about 70 ingredient
 *   buttons, toggling one should not redraw the other 69. That only works if `onToggle` keeps the same
 *   identity between renders (the parent must pass a stable function) and we pass the `id` back to it.
 * - Selected state is NOT shown by colour alone: the border keeps the same 2px width (only its colour changes),
 *   a tint is added, and a check badge appears in a slot that is always reserved (so nothing moves).
 */
import { memo } from 'react';
import { Icon } from './Icon';
import { CheckIcon } from './UiIcons';
import './ChoiceButton.css';

export interface ChoiceButtonProps {
  id: string;
  label: string;
  /** The data `icon` value, passed straight to <Icon name=...>. */
  iconName: string;
  selected: boolean;
  onToggle: (id: string) => void;
  /** The full data-testid, for example "meal-lunch". */
  testId: string;
}

function ChoiceButtonBase({ id, label, iconName, selected, onToggle, testId }: ChoiceButtonProps) {
  return (
    <button
      type="button"
      className={selected ? 'choice-button is-selected' : 'choice-button'}
      aria-pressed={selected}
      data-testid={testId}
      onClick={() => onToggle(id)}
    >
      {/* The badge slot is always in the DOM; CSS only changes its opacity. */}
      <span className="choice-button__badge" aria-hidden="true">
        <CheckIcon size={16} />
      </span>
      <Icon name={iconName} size={40} />
      <span className="choice-button__label">{label}</span>
    </button>
  );
}

export const ChoiceButton = memo(ChoiceButtonBase);
