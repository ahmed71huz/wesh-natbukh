/**
 * FILE: src/main.tsx
 * PURPOSE: Entry point. Loads the global styles, reads the optional ?seed once, and mounts <App/> into <div id="root">.
 * USED BY: index.html (loaded as the module script).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { readSeedFromLocation } from '@/app/seeds';
import './styles/tokens.css';
import './styles/base.css';

const rootElement = document.getElementById('root');
if (rootElement) {
  // Read the seed BEFORE rendering and only once: reading removes ?seed from the URL, and StrictMode
  // may run components twice in development.
  const seed = readSeedFromLocation();
  createRoot(rootElement).render(
    <StrictMode>
      <App seed={seed} />
    </StrictMode>,
  );
}
