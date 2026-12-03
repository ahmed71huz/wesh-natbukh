/**
 * FILE: src/components/useFocusHeading.ts
 * PURPOSE: Moves keyboard/screen-reader focus to the screen heading (#screen-heading) when a new screen appears.
 * USED BY: ScreenLayout.
 *
 * BEGINNER NOTES
 * - useEffect with an empty list `[]` runs once, right after the component first appears on screen.
 * - Each wizard step is a new ScreenLayout, so "once on appear" means "once per screen".
 * - We skip it on the very first page load (nothing has been navigated yet) so the browser's normal start is kept.
 * - preventScroll: true stops the browser from jumping the page while focusing.
 */
import { useEffect } from 'react';
import { hasNavigated } from '@/app/router';

export function useFocusHeading(): void {
  useEffect(() => {
    if (!hasNavigated()) return;
    document.getElementById('screen-heading')?.focus({ preventScroll: true });
  }, []);
}
