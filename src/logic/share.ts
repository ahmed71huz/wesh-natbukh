/**
 * FILE: src/logic/share.ts
 * PURPOSE: Builds the WhatsApp message for the meals the user ticked, and the link that opens WhatsApp with it.
 * USED BY: components/ShareBar.tsx.
 *
 * BEGINNER NOTES
 * - Pure functions: no React and no network. The same input always gives the same text.
 * - "wa.me" is WhatsApp's own link. Opening it shows WhatsApp with the text ready; the user picks the contact and
 *   presses send. We never see a phone number. The text travels to WhatsApp as soon as the link is opened (it is part
 *   of the address); it reaches a contact only when the user presses send.
 * - This is the ONLY file allowed to contain an outside address (guard 6 in tests/unit/guards.test.ts).
 */
import type { PriceUnit } from '@/data/types';
import type { RecipeCost } from '@/logic/cost';

const WHATSAPP_BASE = 'https://wa.me/';

/** One ingredient to buy, summed over every chosen meal. */
export interface ShoppingLine {
  ingredientId: string;
  quantity: number;
  unit: PriceUnit;
}

export interface ShoppingList {
  lines: ShoppingLine[];
  totalSAR: number; // unrounded
}

/**
 * Joins the missing ingredients of several meals: an ingredient needed twice becomes one line with both amounts.
 * Example: meal A needs 0.1 kg onion and meal B needs 0.2 kg onion -> one onion line of 0.3 kg.
 */
export function mergeMissing(costs: readonly RecipeCost[]): ShoppingList {
  const byId = new Map<string, ShoppingLine>();
  let totalSAR = 0;
  for (const cost of costs) {
    totalSAR += cost.missingCostSAR;
    for (const line of cost.lines) {
      // Only 'buy' lines: what the user already has (and staples) is not on the shopping list.
      if (line.status !== 'buy' || line.quantity === null || line.unit === null) continue;
      const found = byId.get(line.ingredientId);
      if (found) found.quantity += line.quantity;
      else byId.set(line.ingredientId, { ingredientId: line.ingredientId, quantity: line.quantity, unit: line.unit });
    }
  }
  return { lines: [...byId.values()], totalSAR };
}

/** The parts of the message, already translated. */
export interface ShareMessage {
  title: string;
  people: string;
  meals: string[];
  buyHeading: string;
  buySections: { heading: string; rows: string[] }[]; // one block per ingredient group
  nothingToBuy: string;
  totalLine: string;
  notes: string[]; // allergy warning, sample-price warning
  siteUrl: string;
}

export function buildShareText(m: ShareMessage): string {
  const sections = m.buySections.flatMap((s) => ['', `${s.heading}:`, ...s.rows.map((row) => `- ${row}`)]);
  const shopping = sections.length > 0 ? [m.buyHeading, ...sections, '', m.totalLine] : [m.nothingToBuy];
  return [
    m.title,
    m.people,
    '',
    ...m.meals.map((name, i) => `${i + 1}. ${name}`),
    '',
    ...shopping,
    '',
    ...m.notes,
    m.siteUrl,
  ].join('\n');
}

/** Example: whatsappUrl('a b') ends with "?text=a%20b". */
export function whatsappUrl(text: string): string {
  return `${WHATSAPP_BASE}?text=${encodeURIComponent(text)}`;
}
