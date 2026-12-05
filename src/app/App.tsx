/**
 * FILE: src/app/App.tsx
 * PURPOSE: Puts the providers together and holds the screen registry (which screen shows for which route).
 * USED BY: main.tsx (and tests, which can swap the screens).
 *
 * BEGINNER NOTES
 * - Providers wrap the app so every component below can read shared values with a hook.
 *   Order, outside to inside: WizardProvider (the choices, including the language) > I18nProvider (translations
 *   for the chosen language) > ErrorBoundary (catches crashes, needs translations so it sits inside I18n) >
 *   DataProvider (the recipe data) > AppShell (header + main).
 * - The language lives in the wizard state, so WizardProvider has to be outside I18nProvider to hand it the language.
 * - The screen registry is a plain `switch`: one case per route name. TypeScript checks that no route is forgotten.
 */
import type { ReactNode } from 'react';
import { AppShell } from '@/app/AppShell';
import { DataProvider } from '@/app/DataContext';
import { WizardProvider, useWizard } from '@/app/WizardContext';
import type { Route } from '@/app/router';
import type { WizardState } from '@/app/wizardState';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { I18nProvider } from '@/i18n/i18n';
import { WelcomeScreen } from '@/screens/WelcomeScreen';
import { MealScreen } from '@/screens/MealScreen';
import { PeopleScreen } from '@/screens/PeopleScreen';
import { IngredientsScreen } from '@/screens/IngredientsScreen';
import { EquipmentScreen } from '@/screens/EquipmentScreen';
import { AllergiesScreen } from '@/screens/AllergiesScreen';
import { BudgetScreen } from '@/screens/BudgetScreen';
import { ResultsScreen } from '@/screens/ResultsScreen';
import { RecipeDetailScreen } from '@/screens/RecipeDetailScreen';
import { DishesScreen } from '@/screens/DishesScreen';

/** The screen registry: which component shows for each route. */
export function renderScreen(route: Route): ReactNode {
  switch (route.name) {
    case 'welcome':
      return <WelcomeScreen />;
    case 'meal':
      return <MealScreen />;
    case 'people':
      return <PeopleScreen />;
    case 'ingredients':
      return <IngredientsScreen />;
    case 'equipment':
      return <EquipmentScreen />;
    case 'allergies':
      return <AllergiesScreen />;
    case 'budget':
      return <BudgetScreen />;
    case 'results':
      return <ResultsScreen />;
    case 'recipe':
    case 'dish':
      return <RecipeDetailScreen />;
    case 'dishes':
      return <DishesScreen />;
  }
}

/** Reads the language from the wizard state and gives it to the translations. */
function LanguageLayer({ children }: { children: ReactNode }) {
  const { lang } = useWizard();
  return <I18nProvider lang={lang}>{children}</I18nProvider>;
}

/** `seed` is a ready-made set of choices read once from ?seed=<id> (see seeds.ts); it also counts as "started". */
export function App({ seed }: { seed?: Partial<WizardState> | null }) {
  const initial = seed ? { ...seed, started: true } : undefined;
  return (
    <WizardProvider initial={initial}>
      <LanguageLayer>
        <ErrorBoundary>
          <DataProvider>
            <AppShell renderScreen={renderScreen} />
          </DataProvider>
        </ErrorBoundary>
      </LanguageLayer>
    </WizardProvider>
  );
}
