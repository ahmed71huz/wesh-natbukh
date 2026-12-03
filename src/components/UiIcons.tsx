/**
 * FILE: src/components/UiIcons.tsx
 * PURPOSE: Our own small inline SVG drawings for the interface: back arrow, plus, minus and check mark.
 * USED BY: ChoiceButton (check), Stepper (plus, minus), AppShell header (back).
 *
 * BEGINNER NOTES
 * - Each SVG uses `currentColor` (via the .ui-icon class), so it takes the colour of the text around it.
 * - They are decorative: aria-hidden and not focusable. The button that holds them has its own text label.
 * - All four are drawings made for this project (own work, CC0). No icon library is used.
 */
import './Icon.css';

export interface UiIconProps {
  /** Size in px (width and height). */
  size?: number;
}

/** Back arrow drawn pointing left (for left-to-right). In Arabic the CSS class icon-flip-rtl mirrors it. */
export function BackIcon({ size = 24 }: UiIconProps) {
  return (
    <svg className="ui-icon icon-flip-rtl" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M15 5 8 12l7 7" />
    </svg>
  );
}

export function PlusIcon({ size = 24 }: UiIconProps) {
  return (
    <svg className="ui-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon({ size = 24 }: UiIconProps) {
  return (
    <svg className="ui-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 12h14" />
    </svg>
  );
}

export function CheckIcon({ size = 24 }: UiIconProps) {
  return (
    <svg className="ui-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
