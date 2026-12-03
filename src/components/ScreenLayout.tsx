/**
 * FILE: src/components/ScreenLayout.tsx
 * PURPOSE: The common frame of every wizard screen: <section>, one <h1>, optional subtitle, content, and a sticky
 *          bottom bar with the Next button and a hint line.
 * USED BY: every screen in src/screens.
 *
 * BEGINNER NOTES
 * - Only AppShell renders <main>; screens render <section> (one <main> per page).
 * - The <h1> has tabIndex={-1}: it cannot be reached with Tab, but code can focus it (useFocusHeading) so keyboard and
 *   screen-reader users start at the top of each new screen.
 * - The hint line is ALWAYS in the DOM (whenever the bottom bar exists) with a reserved height. If it only appeared
 *   when needed, the Next button would jump up and down (layout shift).
 * - The Next button uses the `disabled` attribute, so it cannot be pressed or focused until the screen is valid.
 *   `aria-describedby` points at the hint so a screen reader tells the user WHY it is disabled.
 */
import type { ReactNode } from 'react';
import { useFocusHeading } from './useFocusHeading';
import './ScreenLayout.css';

export interface ScreenLayoutProps {
  /** The section's data-testid, for example 'screen-meal'. */
  testId: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** The bottom bar. Leave it out for screens that have no Next button. */
  next?: { label: string; onClick: () => void; disabled?: boolean; hint?: string };
}

export function ScreenLayout({ testId, title, subtitle, children, next }: ScreenLayoutProps) {
  useFocusHeading();
  return (
    <section className="screen" data-testid={testId}>
      <h1 id="screen-heading" data-testid="screen-heading" tabIndex={-1} className="screen__title">
        {title}
      </h1>
      {subtitle ? <p className="screen__subtitle">{subtitle}</p> : null}
      <div className="screen__content">{children}</div>
      {next ? (
        <div className="screen__bar">
          <p id="next-hint" className="screen__hint" data-testid="next-hint" role="status">
            {next.hint ?? ''}
          </p>
          <button
            type="button"
            className="btn-primary screen__next"
            data-testid="next-button"
            disabled={next.disabled ?? false}
            aria-describedby="next-hint"
            onClick={next.onClick}
          >
            {next.label}
          </button>
        </div>
      ) : null}
    </section>
  );
}
