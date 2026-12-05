/**
 * FILE: src/screens/DishesScreen.tsx
 * PURPOSE: "I want a specific meal": every meal in one list with a search box. Skips the questions of the wizard.
 * USED BY: AppShell via App.tsx (route #/dishes).
 *
 * BEGINNER NOTES
 * - The typed text is local state (useState): it is only needed while this screen is open.
 * - This path does not ask about allergies, so each meal's own page lists what it contains.
 */
import { useState } from 'react';
import { useData } from '@/app/DataContext';
import { Link } from '@/app/router';
import { useI18n } from '@/i18n/i18n';
import { searchRecipes } from '@/logic/search';
import { Icon } from '@/components/Icon';
import { LoadingBlock } from '@/components/LoadingBlock';
import { ScreenLayout } from '@/components/ScreenLayout';
import './DishesScreen.css';

export function DishesScreen() {
  const { t, pick, lang } = useI18n();
  const data = useData();
  const [query, setQuery] = useState('');

  const found =
    data.status === 'ready'
      ? searchRecipes(data.data.recipes, query).sort((a, b) => pick(a.name).localeCompare(pick(b.name), lang))
      : [];

  return (
    <ScreenLayout testId="screen-dishes" title={t('dishes.title')}>
      {data.status !== 'ready' ? (
        <LoadingBlock minHeightRem={24} />
      ) : (
        <div className="dishes">
          <span id="dishes-search-label" className="visually-hidden">
            {t('dishes.search')}
          </span>
          <input
            type="search"
            className="dishes__search"
            data-testid="dishes-search"
            aria-labelledby="dishes-search-label"
            placeholder={t('dishes.search')}
            maxLength={40}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {found.length === 0 ? (
            <p className="dishes__empty" data-testid="dishes-empty" role="status">
              {t('dishes.empty')}
            </p>
          ) : (
            <ul className="dishes__list" data-testid="dishes-list">
              {found.map((r) => (
                <li key={r.id}>
                  <Link to={{ name: 'dish', id: r.id }} className="dishes__item" testId={`dish-${r.id}`}>
                    <Icon name={r.icon} size={40} />
                    <span>{pick(r.name)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ScreenLayout>
  );
}
