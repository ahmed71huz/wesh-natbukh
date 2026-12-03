/**
 * FILE: src/components/ErrorBoundary.tsx
 * PURPOSE: Catches a crash while drawing any component below it and shows a friendly message with a Reload button.
 * USED BY: AppShell (wraps the current screen). Must sit INSIDE <I18nProvider> so the message can be translated.
 *
 * BEGINNER NOTES
 * - An error boundary must be a class component: React has no hook version of "catch errors from my children".
 * - getDerivedStateFromError runs when a child throws; we only remember "something failed".
 * - We never show the error text, a stack trace or a file path to the user (it could leak internals).
 */
import { Component, type ReactNode } from 'react';
import { useI18n } from '@/i18n/i18n';

/** The message shown after a crash (a small function component so it can use the translation hook). */
function ErrorFallback() {
  const { t } = useI18n();
  return (
    <div className="error-fallback" role="alert" data-testid="app-error">
      <p>{t('error.generic')}</p>
      <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
        {t('error.reload')}
      </button>
    </div>
  );
}

interface ErrorBoundaryState {
  failed: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  // Runs when a child throws while rendering. We only remember that something failed, never the error itself.
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  render(): ReactNode {
    return this.state.failed ? <ErrorFallback /> : this.props.children;
  }
}
