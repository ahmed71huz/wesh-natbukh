// @vitest-environment jsdom
/**
 * FILE: tests/unit/peopleBudget.test.tsx
 * PURPOSE: Checks the People and Budget screens: defaults, limits, disabled buttons, slider attributes, Next.
 * USED BY: `npm run test`.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithApp } from '../helpers/render';
import { PeopleScreen } from '@/screens/PeopleScreen';
import { BudgetScreen } from '@/screens/BudgetScreen';

afterEach(() => {
  cleanup();
});

// A button at its limit must have BOTH the disabled property and aria-disabled="true".
function expectLimited(testId: string) {
  const el = screen.getByTestId(testId);
  expect(el).toBeDisabled();
  expect(el).toHaveAttribute('aria-disabled', 'true');
}

describe('PeopleScreen', () => {
  it('shows the defaults 2 adults and 0 children', () => {
    renderWithApp(<PeopleScreen />, { lang: 'en' });
    expect(screen.getByTestId('adults-value')).toHaveTextContent('2');
    expect(screen.getByTestId('children-value')).toHaveTextContent('0');
    expect(screen.getByTestId('people-total')).toHaveTextContent('Total people: 2');
    expect(screen.getByTestId('children-minus')).toBeDisabled();
  });

  it('disables both + buttons at a total of 6 and shows the maximum hint', () => {
    renderWithApp(<PeopleScreen />, { lang: 'en' });
    const hint = screen.getByTestId('people-limit-hint');
    expect(hint).toBeEmptyDOMElement(); // reserved line is present but empty
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByTestId('children-plus'));
    expect(screen.getByTestId('children-value')).toHaveTextContent('3');
    expect(screen.getByTestId('people-total')).toHaveTextContent('Total people: 5');
    expect(screen.getByTestId('adults-plus')).toBeEnabled(); // 5 of 6
    fireEvent.click(screen.getByTestId('adults-plus'));
    expectLimited('adults-plus');
    expectLimited('children-plus');
    expect(screen.getByTestId('people-total')).toHaveTextContent('Total people: 6');
    expect(hint).toHaveTextContent('Maximum 6 people in total.');
    expect(hint).toHaveAttribute('aria-live', 'polite');
  });

  it('disables adults - at 1 adult and shows the minimum hint', () => {
    renderWithApp(<PeopleScreen />, { lang: 'en' });
    fireEvent.click(screen.getByTestId('adults-minus'));
    expect(screen.getByTestId('adults-value')).toHaveTextContent('1');
    expectLimited('adults-minus');
    expect(screen.getByTestId('people-limit-hint')).toHaveTextContent('At least 1 adult is needed.');
  });

  it('goes to ingredients with the Next button', () => {
    renderWithApp(<PeopleScreen />, { lang: 'en' });
    fireEvent.click(screen.getByTestId('next-button'));
    expect(window.location.hash).toBe('#/ingredients');
  });
});

describe('BudgetScreen', () => {
  it('shows a slider with min 20, max 1000, step 5 and value 100', () => {
    renderWithApp(<BudgetScreen />, { lang: 'en' });
    const slider = screen.getByTestId('budget-slider');
    expect(slider).toHaveAttribute('type', 'range');
    expect(slider).toHaveAttribute('min', '20');
    expect(slider).toHaveAttribute('max', '1000');
    expect(slider).toHaveAttribute('step', '5');
    expect(slider).toHaveValue('100');
    expect(slider).toHaveAttribute('aria-valuenow', '100');
    expect(slider).toHaveAttribute('aria-valuemin', '20');
    expect(slider).toHaveAttribute('aria-valuemax', '1000');
    expect(slider).toHaveAttribute('aria-valuetext', '100 SAR');
    expect(screen.getByRole('slider', { name: 'Budget in SAR' })).toBe(slider);
    expect(screen.getByTestId('budget-value')).toHaveTextContent('100 SAR');
    expect(screen.getByText('From 20 to 1000')).toBeInTheDocument();
  });

  it('changes by 5 with the + and - buttons and aria-valuenow follows the state', () => {
    renderWithApp(<BudgetScreen />, { lang: 'en' });
    fireEvent.click(screen.getByTestId('budget-plus'));
    expect(screen.getByTestId('budget-slider')).toHaveAttribute('aria-valuenow', '105');
    expect(screen.getByTestId('budget-value')).toHaveTextContent('105 SAR');
    fireEvent.click(screen.getByTestId('budget-minus'));
    fireEvent.click(screen.getByTestId('budget-minus'));
    expect(screen.getByTestId('budget-slider')).toHaveAttribute('aria-valuenow', '95');
  });

  it('follows the slider when it is moved', () => {
    renderWithApp(<BudgetScreen />, { lang: 'en' });
    fireEvent.change(screen.getByTestId('budget-slider'), { target: { value: '250' } });
    expect(screen.getByTestId('budget-slider')).toHaveAttribute('aria-valuenow', '250');
    expect(screen.getByTestId('budget-value')).toHaveTextContent('250 SAR');
  });

  it('disables - at 20 and + at 1000', () => {
    renderWithApp(<BudgetScreen />, { lang: 'en', state: { budget: 20 } });
    expectLimited('budget-minus');
    expect(screen.getByTestId('budget-plus')).toBeEnabled();
    cleanup();
    renderWithApp(<BudgetScreen />, { lang: 'en', state: { budget: 1000 } });
    expectLimited('budget-plus');
    expect(screen.getByTestId('budget-minus')).toBeEnabled();
  });

  it('goes to results with the Next button', () => {
    renderWithApp(<BudgetScreen />, { lang: 'en' });
    fireEvent.click(screen.getByTestId('next-button'));
    expect(window.location.hash).toBe('#/results');
  });
});
