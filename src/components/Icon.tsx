/**
 * FILE: src/components/Icon.tsx
 * PURPOSE: THE only component that draws a data `icon` value. The value is either an emoji ("🍚") or "svg:<name>".
 * USED BY: ChoiceButton, recipe cards, the detail screen (every place that shows a recipe/ingredient/equipment/allergen icon).
 *
 * BEGINNER NOTES
 * - The output is always the same fixed-size box (see Icon.css), so the page never jumps when an emoji font differs.
 * - The icon is decoration only (aria-hidden): the text label next to it is what screen readers read.
 * - No <img>, no URL, no network request: an emoji is just text, an SVG glyph is an inline component.
 */
import type { CSSProperties } from 'react';
import { GLYPHS } from './glyphs';
import './Icon.css';

const SVG_PREFIX = 'svg:';

export interface IconProps {
  /** The raw `icon` field from the data: an emoji string or 'svg:<name>'. */
  name: string;
  /** Box size in px. Default 40. */
  size?: number;
  /** Accepted for compatibility with older callers and ignored (nothing is loaded, so nothing to prioritise). */
  eager?: boolean;
}

export function Icon({ name, size = 40 }: IconProps) {
  // `--icon-size` is a CSS custom property read by Icon.css. React applies it through the CSSOM, which the CSP allows.
  // (The cast is needed because TypeScript does not know custom property names.)
  const boxStyle = { '--icon-size': `${size}px` } as CSSProperties;

  if (name.startsWith(SVG_PREFIX)) {
    const glyphName = name.slice(SVG_PREFIX.length);
    // hasOwn so a name like "svg:constructor" cannot pick up something inherited from Object.prototype.
    const Glyph = Object.hasOwn(GLYPHS, glyphName) ? GLYPHS[glyphName] : undefined;
    if (Glyph) {
      return (
        <span className="icon" aria-hidden="true" data-icon-kind="svg" style={boxStyle}>
          <Glyph size={size} />
        </span>
      );
    }
    // Unknown glyph: draw the same empty box so the layout is identical.
    return <span className="icon" aria-hidden="true" data-icon-kind="missing" style={boxStyle} />;
  }

  if (name === '') {
    return <span className="icon" aria-hidden="true" data-icon-kind="missing" style={boxStyle} />;
  }

  // Emoji: the text itself, drawn by the device's own emoji font.
  return (
    <span className="icon" aria-hidden="true" data-icon-kind="emoji" style={boxStyle}>
      {name}
    </span>
  );
}
