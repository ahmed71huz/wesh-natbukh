// @vitest-environment jsdom
/**
 * FILE: tests/unit/components.test.tsx
 * PURPOSE: Checks the shared UI components (Icon, ChoiceButton, ChoiceGrid, Stepper, Money, ScreenLayout, ErrorBoundary...).
 * USED BY: `npm run test`.
 */
import '@testing-library/jest-dom/vitest'; // makes the matcher types (toBeDisabled...) visible to TypeScript
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '../helpers/render';

// Replace the (empty) glyph registry with one test glyph. vi.mock is moved to the top of the file by Vitest.
vi.mock('@/components/glyphs', () => ({
  GLYPHS: {
    'test-glyph': ({ size }: { size: number }) => (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r="20" fill="currentColor" />
      </svg>
    ),
  },
}));

import { Icon } from '@/components/Icon';
import { ChoiceButton } from '@/components/ChoiceButton';
import { ChoiceGrid } from '@/components/ChoiceGrid';
import { Stepper } from '@/components/Stepper';
import { Money } from '@/components/Money';
import { Num } from '@/components/Num';
import { AllergyNotice } from '@/components/AllergyNotice';
import { LoadingBlock } from '@/components/LoadingBlock';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ScreenLayout } from '@/components/ScreenLayout';
import { BackIcon, CheckIcon, MinusIcon, PlusIcon } from '@/components/UiIcons';

afterEach(() => {
  cleanup(); // vitest has no globals, so unmount by hand
  vi.restoreAllMocks();
});

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

describe('Icon', () => {
  it('renders an emoji as text in an aria-hidden .icon span with a 40px box by default', () => {
    const { container } = renderWithApp(<Icon name="🍚" />);
    const span = container.querySelector('span.icon');
    expect(span).not.toBeNull();
    expect(span).toHaveTextContent('🍚');
    expect(span).toHaveAttribute('aria-hidden', 'true');
    expect(span).toHaveAttribute('data-icon-kind', 'emoji');
    expect((span as HTMLElement).style.getPropertyValue('--icon-size')).toBe('40px');
  });

  it('uses the size prop for the box (56)', () => {
    const { container } = renderWithApp(<Icon name="🍚" size={56} />);
    expect((container.querySelector('span.icon') as HTMLElement).style.getPropertyValue('--icon-size')).toBe('56px');
  });

  it('renders the same empty box for an unknown svg name and an empty value, without throwing', () => {
    for (const name of ['svg:unknown', '', 'svg:constructor', 'svg:']) {
      const { container } = renderWithApp(<Icon name={name} />);
      const span = container.querySelector('span.icon');
      expect(span).toHaveAttribute('data-icon-kind', 'missing');
      expect(span).toHaveAttribute('aria-hidden', 'true');
      expect(span).toBeEmptyDOMElement();
      expect((span as HTMLElement).style.getPropertyValue('--icon-size')).toBe('40px');
      cleanup();
    }
  });

  it('renders a registered glyph as an aria-hidden inline <svg>', () => {
    const { container } = renderWithApp(<Icon name="svg:test-glyph" size={48} />);
    const span = container.querySelector('span.icon');
    expect(span).toHaveAttribute('data-icon-kind', 'svg');
    const svg = span?.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', '48');
  });

  it('never outputs <img>, src, href, http or url( (no network request is possible)', () => {
    for (const name of ['🍚', '👨‍👩‍👧', 'svg:test-glyph', 'svg:unknown', '']) {
      const { container } = renderWithApp(<Icon name={name} />);
      const html = container.innerHTML;
      expect(html).not.toContain('<img');
      expect(html).not.toContain('src=');
      expect(html).not.toContain('href=');
      expect(html).not.toContain('http');
      expect(html).not.toContain('url(');
      cleanup();
    }
  });

  it('Icon.css has a fixed box from --icon-size and a constant line-height', () => {
    const css = readSource('src/components/Icon.css');
    expect(css).toContain('line-height: 1;');
    expect(css).toContain('inline-size: var(--icon-size);');
    expect(css).toContain('block-size: var(--icon-size);');
  });
});

describe('UiIcons', () => {
  it('draws aria-hidden, non-focusable svgs; only the back arrow is mirrored in RTL', () => {
    const { container } = renderWithApp(
      <>
        <BackIcon />
        <PlusIcon />
        <MinusIcon />
        <CheckIcon />
      </>,
    );
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(4);
    svgs.forEach((svg) => {
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
    });
    expect(container.querySelectorAll('svg.icon-flip-rtl')).toHaveLength(1);
  });
});

describe('ChoiceButton', () => {
  it('is a real button with aria-pressed, a label and an aria-hidden icon (no <img>)', () => {
    const { container } = renderWithApp(
      <ChoiceButton id="lunch" label="Lunch" iconName="🍛" selected={false} onToggle={() => {}} testId="meal-lunch" />,
      { lang: 'en' },
    );
    const button = screen.getByTestId('meal-lunch');
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveTextContent('Lunch');
    const icon = button.querySelector('.icon');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveTextContent('🍛');
    expect(container.querySelector('img')).toBeNull();
  });

  it('calls onToggle with its id and shows the selected state', () => {
    const onToggle = vi.fn();
    const { rerender } = renderWithApp(
      <ChoiceButton id="rice" label="Rice" iconName="🍚" selected={false} onToggle={onToggle} testId="ingredient-rice" />,
    );
    fireEvent.click(screen.getByTestId('ingredient-rice'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('rice');

    // The check badge slot exists in both states (reserved space), only the class changes.
    expect(screen.getByTestId('ingredient-rice').querySelector('.choice-button__badge')).not.toBeNull();
    rerender(
      <ChoiceButton id="rice" label="Rice" iconName="🍚" selected onToggle={onToggle} testId="ingredient-rice" />,
    );
    const selected = screen.getByTestId('ingredient-rice');
    expect(selected).toHaveAttribute('aria-pressed', 'true');
    expect(selected).toHaveClass('is-selected');
    expect(selected.querySelector('.choice-button__badge')).not.toBeNull();
  });

  it('CSS keeps the border and weight constant, and sizes follow the contract', () => {
    const css = readSource('src/components/ChoiceButton.css');
    expect(css).toContain('min-block-size: var(--choice-min);');
    expect(css).toContain('min-block-size: 2lh;');
    // font-weight is declared once, on the base rule only (never in the selected rule).
    expect(css.match(/font-weight/g)).toHaveLength(1);
    const selectedRule = /\.choice-button\.is-selected\s*\{[^}]*\}/.exec(css)?.[0] ?? '';
    expect(selectedRule).not.toContain('border-width');
    expect(selectedRule).not.toContain('font-weight');
  });
});

describe('ChoiceGrid', () => {
  it('renders a labelled group with the requested number of columns', () => {
    const { container } = renderWithApp(
      <ChoiceGrid columns={3} labelledBy="title-1">
        <p>child</p>
      </ChoiceGrid>,
    );
    const group = container.querySelector('[role="group"]');
    expect(group).toHaveAttribute('aria-labelledby', 'title-1');
    expect(group).toHaveClass('choice-grid--3');
    expect(group).toHaveTextContent('child');
  });
});

describe('Stepper', () => {
  function renderStepper(overrides: { decreaseDisabled?: boolean; increaseDisabled?: boolean; value?: number } = {}) {
    const onDecrease = vi.fn();
    const onIncrease = vi.fn();
    renderWithApp(
      <Stepper
        id="adults"
        label="Adults"
        value={overrides.value ?? 2}
        onDecrease={onDecrease}
        onIncrease={onIncrease}
        decreaseDisabled={overrides.decreaseDisabled ?? false}
        increaseDisabled={overrides.increaseDisabled ?? false}
        decreaseLabel="Remove an adult"
        increaseLabel="Add an adult"
      />,
    );
    return { onDecrease, onIncrease };
  }

  it('shows the value in a polite live region and names the buttons', () => {
    renderStepper({ value: 3 });
    const value = screen.getByTestId('adults-value');
    expect(value).toHaveTextContent('3');
    expect(value).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Remove an adult' })).toBe(screen.getByTestId('adults-minus'));
    expect(screen.getByRole('button', { name: 'Add an adult' })).toBe(screen.getByTestId('adults-plus'));
  });

  it('calls the handlers when enabled', () => {
    const { onDecrease, onIncrease } = renderStepper();
    fireEvent.click(screen.getByTestId('adults-minus'));
    fireEvent.click(screen.getByTestId('adults-plus'));
    expect(onDecrease).toHaveBeenCalledTimes(1);
    expect(onIncrease).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('adults-minus')).toHaveAttribute('aria-disabled', 'false');
  });

  it('disables only the button at its limit, with both disabled and aria-disabled', () => {
    renderStepper({ decreaseDisabled: true });
    const minus = screen.getByTestId('adults-minus');
    const plus = screen.getByTestId('adults-plus');
    expect(minus).toBeDisabled();
    expect(minus).toHaveAttribute('aria-disabled', 'true');
    expect(plus).toBeEnabled();
    expect(plus).toHaveAttribute('aria-disabled', 'false');
  });

  it('disables the plus button when the increase limit is reached', () => {
    const { onIncrease } = renderStepper({ increaseDisabled: true });
    const plus = screen.getByTestId('adults-plus');
    expect(plus).toBeDisabled();
    expect(plus).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(plus);
    expect(onIncrease).not.toHaveBeenCalled();
    expect(screen.getByTestId('adults-minus')).toBeEnabled();
  });
});

describe('Money and Num', () => {
  it('shows a row price with 2 decimals and SAR in English, inside a <bdi>', () => {
    const { container } = renderWithApp(<Money value={4.8} precision="row" />, { lang: 'en' });
    const bdi = container.querySelector('bdi');
    expect(bdi).toHaveTextContent('4.80');
    expect(container).toHaveTextContent('4.80 SAR');
  });

  it('shows a whole price rounded (4.8 -> 5) and is the default precision', () => {
    const { container } = renderWithApp(<Money value={4.8} />, { lang: 'en' });
    expect(container.querySelector('bdi')?.textContent).toBe('5');
    expect(container).toHaveTextContent('5 SAR');
  });

  it('uses the Arabic currency word in Arabic', () => {
    const { container } = renderWithApp(<Money value={4.8} precision="whole" />, { lang: 'ar' });
    expect(container.querySelector('bdi')?.textContent).toBe('5');
    expect(container).toHaveTextContent('ر.س');
    expect(container).not.toHaveTextContent('SAR');
  });

  it('keeps zero and exact values correct', () => {
    const { container } = renderWithApp(<Money value={0} precision="row" />, { lang: 'en' });
    expect(container.querySelector('bdi')?.textContent).toBe('0.00');
  });

  it('Num wraps a number or string in a <bdi>', () => {
    const { container } = renderWithApp(
      <p>
        <Num value={7} />
        <Num value="2026-11-23" />
      </p>,
    );
    const items = container.querySelectorAll('bdi');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('7');
    expect(items[1]).toHaveTextContent('2026-11-23');
  });
});

describe('AllergyNotice and LoadingBlock', () => {
  it('AllergyNotice is a note with the translated text', () => {
    renderWithApp(<AllergyNotice />, { lang: 'en' });
    const note = screen.getByTestId('allergy-notice');
    expect(note).toHaveAttribute('role', 'note');
    expect(note).toHaveTextContent('Always check the product label if you have an allergy.');
  });

  it('LoadingBlock is a status with the loading text and a reserved height', () => {
    renderWithApp(<LoadingBlock minHeightRem={8} />, { lang: 'en' });
    const block = screen.getByRole('status');
    expect(block).toHaveTextContent('Loading...');
    expect(block.style.getPropertyValue('--loading-min-h')).toBe('8rem');
  });
});

describe('ScreenLayout', () => {
  it('renders one h1 (tabIndex -1) inside a section with the given test id', () => {
    renderWithApp(
      <ScreenLayout testId="screen-meal" title="Pick a meal" subtitle="Choose one.">
        <p>content</p>
      </ScreenLayout>,
    );
    const section = screen.getByTestId('screen-meal');
    expect(section.tagName).toBe('SECTION');
    const headings = section.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveAttribute('tabindex', '-1');
    expect(headings[0]).toHaveAttribute('id', 'screen-heading');
    expect(screen.getByTestId('screen-heading')).toHaveTextContent('Pick a meal');
    expect(section).toHaveTextContent('Choose one.');
    expect(section).toHaveTextContent('content');
    // No Next bar when `next` is not given.
    expect(screen.queryByTestId('next-button')).toBeNull();
  });

  it('Next follows the disabled prop, calls onClick, and the hint shows in next-hint', () => {
    const onClick = vi.fn();
    const { rerender } = renderWithApp(
      <ScreenLayout testId="screen-meal" title="T" next={{ label: 'Next', onClick, disabled: true, hint: 'Choose one meal.' }}>
        <p>x</p>
      </ScreenLayout>,
    );
    const next = screen.getByTestId('next-button');
    expect(next).toBeDisabled();
    expect(next).toHaveAttribute('aria-describedby', 'next-hint');
    const hint = screen.getByTestId('next-hint');
    expect(hint).toHaveTextContent('Choose one meal.');
    expect(hint).toHaveAttribute('role', 'status');

    rerender(
      <ScreenLayout testId="screen-meal" title="T" next={{ label: 'Next', onClick }}>
        <p>x</p>
      </ScreenLayout>,
    );
    expect(screen.getByTestId('next-button')).toBeEnabled();
    // The hint line stays in the DOM (empty) so the bar never changes height.
    expect(screen.getByTestId('next-hint')).toBeEmptyDOMElement();
    fireEvent.click(screen.getByTestId('next-button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps the bottom bar sticky and the hint height reserved in CSS', () => {
    const css = readSource('src/components/ScreenLayout.css');
    expect(css).toContain('position: sticky;');
    expect(css).toMatch(/\.screen__hint\s*\{[^}]*min-block-size:/);
  });
});

describe('ErrorBoundary', () => {
  function Boom(): never {
    throw new Error('secret internal detail /src/file.ts');
  }

  it('shows the friendly text and a Reload button, and never the error message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); // React logs caught errors; keep the test output clean
    const { container } = renderWithApp(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
      { lang: 'en' },
    );
    expect(screen.getByTestId('app-error')).toHaveTextContent('Something went wrong. Please reload the page.');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(container).not.toHaveTextContent('secret internal detail');
    expect(container).not.toHaveTextContent('/src/file.ts');
  });

  it('renders its children when nothing fails', () => {
    renderWithApp(
      <ErrorBoundary>
        <p>all good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('all good')).toBeInTheDocument();
    expect(screen.queryByTestId('app-error')).toBeNull();
  });
});

describe('stylesheets', () => {
  const files = [
    'src/styles/tokens.css',
    'src/styles/base.css',
    'src/components/Icon.css',
    'src/components/ChoiceButton.css',
    'src/components/ChoiceGrid.css',
    'src/components/Stepper.css',
    'src/components/AllergyNotice.css',
    'src/components/ScreenLayout.css',
  ];

  it('component CSS contains no raw colours and no physical left/right properties', () => {
    for (const file of files) {
      const css = readSource(file);
      expect(css.length).toBeGreaterThan(0);
      if (file !== 'src/styles/tokens.css') {
        expect(css, `${file} has a raw hex colour`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      }
      expect(css, `${file} has a physical property`).not.toMatch(
        /(margin|padding|border)-(left|right)|(^|[\s{;])(left|right)\s*:|text-align:\s*(left|right)|float\s*:/m,
      );
    }
  });

  it('base.css has the focus ring, reduced-motion block and .visually-hidden, and imports nothing', () => {
    const css = readSource('src/styles/base.css');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('outline: 3px solid var(--color-focus);');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('.visually-hidden');
    expect(css).toContain('html[lang=\'ar\']');
    expect(css).toContain('.app-container');
    expect(css).not.toContain('@import');
    expect(css).not.toContain('url(');
  });

  it('tokens.css defines the colour tokens from the architecture', () => {
    const css = readSource('src/styles/tokens.css');
    for (const token of ['--color-bg', '--color-primary', '--color-focus', '--tap-min', '--container-max', '--header-h', '--space-8']) {
      expect(css).toContain(`${token}:`);
    }
    expect(css).not.toContain('url(');
  });
});
