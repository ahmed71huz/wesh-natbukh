/**
 * FILE: src/i18n/fill.ts
 * PURPOSE: Replaces each {name} with vars[name]; an unknown placeholder is left as written.
 * USED BY: i18n.tsx, message.ts.
 */
export function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
  );
}
