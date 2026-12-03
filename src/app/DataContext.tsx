/**
 * FILE: src/app/DataContext.tsx
 * PURPOSE: Loads the recipe/ingredient/price data once and shares it with every screen.
 * USED BY: App (wraps the shell), screens (useData), tests (pass `value` to skip loading).
 *
 * BEGINNER NOTES
 * - The data has three states: 'loading' (still fetching), 'error' (failed) and 'ready' (has the data).
 *   A screen checks `status` first, so it never reads data that is not there yet.
 * - useEffect runs AFTER the first paint, so the Welcome screen appears immediately and the data loads behind it.
 * - ingredientById is a Map (id -> ingredient) built once, so screens can look an ingredient up fast.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadAllData } from '@/data/dataSource';
import type { AppData, Ingredient } from '@/data/types';

export type DataState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AppData; ingredientById: ReadonlyMap<string, Ingredient> };

const LOADING: DataState = { status: 'loading' };
const DataContext = createContext<DataState>(LOADING);

/** Builds the ready state from loaded data (also handy for tests). */
export function makeReadyState(data: AppData): DataState {
  return { status: 'ready', data, ingredientById: new Map(data.ingredients.map((i) => [i.id, i])) };
}

/** `value` is for tests: when given, nothing is loaded and that state is shared as it is. */
export function DataProvider(props: { children: ReactNode; value?: DataState }) {
  const { children, value } = props;
  const [loaded, setLoaded] = useState<DataState>(LOADING);

  useEffect(() => {
    if (value) return; // a test gave us the state, so there is nothing to load
    let cancelled = false; // stops a late answer from updating an unmounted component
    loadAllData().then(
      (data) => {
        if (!cancelled) setLoaded(makeReadyState(data));
      },
      () => {
        // The error details are never shown or logged; the user sees a friendly message and a Reload button.
        if (!cancelled) setLoaded({ status: 'error' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [value]);

  return <DataContext.Provider value={value ?? loaded}>{children}</DataContext.Provider>;
}

/** Reads the data state. Always check `status` before using `data`. */
export function useData(): DataState {
  return useContext(DataContext);
}
