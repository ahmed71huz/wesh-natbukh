/**
 * FILE: src/app/WizardContext.tsx
 * PURPOSE: Makes the wizard state available to every screen without passing props through each level.
 * USED BY: AppShell / App (wraps the app in WizardProvider), screens (useWizard, useWizardDispatch).
 *
 * BEGINNER NOTES
 * - Context: a way to put a value "in the air" above a part of the component tree so any component
 *   below can read it with a hook, instead of passing it down as props.
 * - useReducer: like useState, but state changes go through the reducer function in wizardState.ts.
 *   `const [state, dispatch] = useReducer(wizardReducer, initial)`; calling dispatch({ type: 'start' })
 *   runs the reducer and re-renders with the new state.
 * - Why TWO contexts? A component that reads a context re-renders whenever that context's value changes.
 *   `dispatch` never changes, so it lives in its own context: a button that only needs to dispatch
 *   does not re-render when the state changes.
 */
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';
import {
  initialWizardState,
  wizardReducer,
  type WizardAction,
  type WizardState,
} from '@/app/wizardState';

// null means "no provider above this component" (we throw a clear error in that case).
const WizardStateContext = createContext<WizardState | null>(null);
const WizardDispatchContext = createContext<Dispatch<WizardAction> | null>(null);

/** Wraps the app. `initial` lets tests start from a chosen state. */
export function WizardProvider(props: { children: ReactNode; initial?: Partial<WizardState> }) {
  // The third argument is a function that runs once to build the starting state.
  const [state, dispatch] = useReducer(wizardReducer, props.initial, (initial) => ({
    ...initialWizardState,
    ...initial,
  }));
  return (
    <WizardStateContext.Provider value={state}>
      <WizardDispatchContext.Provider value={dispatch}>{props.children}</WizardDispatchContext.Provider>
    </WizardStateContext.Provider>
  );
}

/** Reads the current wizard state. Re-renders the caller when the state changes. */
export function useWizard(): WizardState {
  const state = useContext(WizardStateContext);
  if (state === null) throw new Error('useWizard must be used inside <WizardProvider>');
  return state;
}

/** Returns dispatch. Its identity never changes, so it never causes a re-render. */
export function useWizardDispatch(): Dispatch<WizardAction> {
  const dispatch = useContext(WizardDispatchContext);
  if (dispatch === null) throw new Error('useWizardDispatch must be used inside <WizardProvider>');
  return dispatch;
}
