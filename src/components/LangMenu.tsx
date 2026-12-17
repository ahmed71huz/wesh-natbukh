/**
 * FILE: src/components/LangMenu.tsx
 * PURPOSE: A drop-down list of languages: one button shows the current choice, pressing it opens the list.
 * USED BY: screens/WelcomeScreen.tsx (language of the site), components/ShareBar.tsx (language of the message).
 *
 * BEGINNER NOTES
 * - <details> and <summary> are HTML elements that open and close by themselves, with mouse, touch and keyboard.
 *   We only close the list after a choice, or when Escape is pressed.
 */
import { useRef, type KeyboardEvent } from 'react';
import './LangMenu.css';

export interface LangOption<T extends string> {
  code: T;
  label: string;
  lang?: string; // set when the label is written in that language, so a screen reader pronounces it correctly
}

interface Props<T extends string> {
  options: readonly LangOption<T>[];
  value: T;
  onChange: (code: T) => void;
  menuTestId: string;
  optionTestId: (code: T) => string;
  caption?: string; // text before the current choice, for example "Message language"
  labelledBy?: string;
  opensUp?: boolean; // for a list at the bottom of the screen
}

export function LangMenu<T extends string>({ options, value, onChange, menuTestId, optionTestId, caption, labelledBy, opensUp }: Props<T>) {
  const ref = useRef<HTMLDetailsElement>(null);
  const current = options.find((o) => o.code === value);

  const close = () => {
    const menu = ref.current;
    if (!menu) return;
    menu.open = false;
    menu.querySelector('summary')?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && ref.current?.open) close();
  };

  return (
    <details ref={ref} className={opensUp ? 'lang-menu lang-menu--up' : 'lang-menu'} aria-labelledby={labelledBy}>
      <summary className="lang-menu__current" data-testid={menuTestId} onKeyDown={onKeyDown}>
        {caption ? `${caption}: ` : ''}
        <span lang={current?.lang}>{current?.label}</span>
      </summary>
      <div className="lang-menu__list">
        {options.map((o) => (
          <button
            key={o.code}
            type="button"
            lang={o.lang}
            className="lang-menu__option"
            aria-pressed={o.code === value}
            data-testid={optionTestId(o.code)}
            onKeyDown={onKeyDown}
            onClick={() => {
              onChange(o.code);
              close();
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </details>
  );
}
