/**
 * FILE: src/components/glyphs.tsx
 * PURPOSE: Our own original SVG drawings for equipment that has no good emoji (air fryer, oven, microwave, pot, pan).
 *          Looked up by name for icons written as "svg:<name>" in the data.
 * USED BY: Icon.tsx (reads GLYPHS).
 *
 * BEGINNER NOTES
 * - Each glyph is a tiny function that returns an <svg>. The drawing area is 48 x 48 units; `size` only scales it.
 * - They use `currentColor`, so they take the text colour of the parent (Icon.css sets it).
 * - Style: thick rounded outlines (stroke 3), no fill except small solid dots, so they stay readable at small sizes.
 * - All shapes were drawn by hand for this project (own work, CC0). Nothing was traced or copied from an icon set.
 * - The keys of GLYPHS must match SVG_GLYPH_NAMES in src/data/glyphNames.ts (a unit test checks this).
 */
import type { JSX } from 'react';

export type GlyphComponent = (props: { size: number }) => JSX.Element;

// Shared look for every glyph: outline only, round ends and corners.
const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** Air fryer: a rounded tall body, a top vent, a pull-out basket with a handle, and a control dot. */
const AirFryer: GlyphComponent = ({ size }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" {...LINE}>
    <rect x="9" y="5" width="30" height="38" rx="9" />
    <path d="M17 12h14" />
    <rect x="14" y="20" width="20" height="16" rx="4" />
    <path d="M19 28h10" />
    <circle cx="33" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

/** Oven: a box with a control strip on top (two knobs), a door with a handle and a window. */
const Oven: GlyphComponent = ({ size }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" {...LINE}>
    <rect x="5" y="6" width="38" height="36" rx="5" />
    <path d="M5 16h38" />
    <circle cx="13" cy="11" r="1.8" fill="currentColor" stroke="none" />
    <circle cx="21" cy="11" r="1.8" fill="currentColor" stroke="none" />
    <path d="M14 22h20" />
    <rect x="12" y="27" width="24" height="10" rx="3" />
  </svg>
);

/** Microwave: a wide box, a big window on the left and a small panel with buttons on the right. */
const Microwave: GlyphComponent = ({ size }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" {...LINE}>
    <rect x="3" y="10" width="42" height="28" rx="5" />
    <rect x="8" y="15" width="22" height="18" rx="3" />
    <path d="M35 15v18" />
    <circle cx="40" cy="19" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="40" cy="25" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="40" cy="31" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

/** Pot: a tall round-cornered pot with a lid knob and two side handles. */
const Pot: GlyphComponent = ({ size }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" {...LINE}>
    <path d="M11 20h26v14a7 7 0 0 1-7 7H18a7 7 0 0 1-7-7z" />
    <path d="M8 20h32" />
    <path d="M11 25H5M37 25h6" />
    <path d="M20 14h8" />
    <path d="M24 14v-3" />
  </svg>
);

/** Pan: a shallow round pan seen from the side with one long handle. */
const Pan: GlyphComponent = ({ size }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" {...LINE}>
    <path d="M4 20h28v6a9 9 0 0 1-9 9H13a9 9 0 0 1-9-9z" />
    <path d="M32 22h12" />
    <path d="M12 12c0-3 3-3 3-6M20 12c0-3 3-3 3-6" />
  </svg>
);

// The registry. Keys are the names WITHOUT the "svg:" prefix.
export const GLYPHS: Readonly<Record<string, GlyphComponent>> = {
  'air-fryer': AirFryer,
  oven: Oven,
  microwave: Microwave,
  pot: Pot,
  pan: Pan,
};
