/**
 * FILE: src/components/Stepper.tsx
 * PURPOSE: A "- value +" control for small whole numbers (adults, children).
 * USED BY: PeopleScreen.
 *
 * BEGINNER NOTES
 * - `aria-live="polite"` on the value: a screen reader announces the new number after each press.
 * - A button at its limit gets BOTH `disabled` (cannot be pressed or focused) and `aria-disabled="true"`
 *   (explicit for tools that read the attribute).
 * - The buttons are icon-only, so their accessible name comes from `aria-label` (decreaseLabel / increaseLabel).
 */
import { MinusIcon, PlusIcon } from './UiIcons';
import './Stepper.css';

export interface StepperProps {
  id: 'adults' | 'children';
  label: string;
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseDisabled: boolean;
  increaseDisabled: boolean;
  decreaseLabel: string;
  increaseLabel: string;
}

export function Stepper(props: StepperProps) {
  const { id, label, value, onDecrease, onIncrease, decreaseDisabled, increaseDisabled, decreaseLabel, increaseLabel } = props;
  return (
    <div className="stepper">
      <span className="stepper__label" id={`${id}-label`}>
        {label}
      </span>
      <div className="stepper__controls">
        <button
          type="button"
          className="stepper__button"
          data-testid={`${id}-minus`}
          aria-label={decreaseLabel}
          disabled={decreaseDisabled}
          aria-disabled={decreaseDisabled}
          onClick={onDecrease}
        >
          <MinusIcon size={24} />
        </button>
        <span className="stepper__value" data-testid={`${id}-value`} aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          className="stepper__button"
          data-testid={`${id}-plus`}
          aria-label={increaseLabel}
          disabled={increaseDisabled}
          aria-disabled={increaseDisabled}
          onClick={onIncrease}
        >
          <PlusIcon size={24} />
        </button>
      </div>
    </div>
  );
}
