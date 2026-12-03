/**
 * FILE: src/data/glyphNames.ts
 * PURPOSE: The list of names allowed after "svg:" in an icon field (for example "svg:air-fryer").
 * USED BY: scripts/validate-data.ts (rule D-ICON-SVG) and the Icon component (T-16).
 * NOTE: T-16 takes this file over and adds a name here for every new SVG glyph it draws.
 */

// Kebab-case names of the SVG glyphs that exist. The five initial names are the equipment icons.
export const SVG_GLYPH_NAMES: readonly string[] = ['air-fryer', 'oven', 'microwave', 'pot', 'pan'];
