/**
 * FILE: src/components/Num.tsx
 * PURPOSE: Shows a number (or a Latin-letter string such as a date) safely inside Arabic text.
 * USED BY: Money, screens (counts, dates).
 *
 * BEGINNER NOTE: <bdi> ("bidirectional isolation") tells the browser to lay this piece out on its own,
 * so digits and Latin text do not get shuffled by the surrounding right-to-left sentence.
 */
export function Num({ value }: { value: number | string }) {
  return <bdi>{value}</bdi>;
}
