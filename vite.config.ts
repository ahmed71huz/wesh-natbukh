/**
 * FILE: vite.config.ts
 * PURPOSE: Settings for Vite (dev server + production build) and for Vitest (unit tests).
 * USED BY: `npm run dev`, `npm run build`, `npm run test` (Vite and Vitest read this file).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The folder this file lives in = the project root.
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/**
 * Reads the build output folder from the DIST_DIR environment variable (default "dist").
 * Why we check it: a wrong value like "../../something" would make the build write
 * (and clean!) a folder outside the project. So we refuse anything outside the project.
 */
function resolveDistDir(): string {
  const requested = process.env.DIST_DIR ?? 'dist';
  const resolved = path.resolve(projectRoot, requested);
  const inside = resolved !== projectRoot && resolved.startsWith(projectRoot + path.sep);
  if (!inside) {
    throw new Error(`DIST_DIR must be a folder inside the project (got "${requested}")`);
  }
  return resolved;
}

/** Reads the dev server port from PORT (default 5173). Fails with a message naming PORT. */
function resolvePort(): number {
  const raw = process.env.PORT;
  if (raw === undefined || raw === '') return 5173;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a whole number from 1 to 65535 (got "${raw}")`);
  }
  return port;
}

const outDir = resolveDistDir();

export default defineConfig({
  plugins: [react()],
  // './' makes asset paths relative, so the built site works from any static folder.
  base: './',
  // Each parallel agent gets its own cache folder (see ARCHITECTURE section 11).
  cacheDir: path.join(projectRoot, '.tmp', `vite-cache-${path.basename(outDir)}`),
  resolve: {
    // "@/x" means "src/x" (the same alias is set in tsconfig.json).
    alias: { '@': path.join(projectRoot, 'src') },
  },
  build: {
    outDir,
    emptyOutDir: true,
    // 0 = never inline files as data: URIs (our CSP does not allow them).
    assetsInlineLimit: 0,
    // One single CSS file (fewer requests, simpler CSP).
    cssCodeSplit: false,
    sourcemap: false,
  },
  server: { port: resolvePort() },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    // Adds matchers like toBeInTheDocument() to every test.
    setupFiles: ['@testing-library/jest-dom/vitest'],
    // Plain node by default; component tests opt in with `// @vitest-environment jsdom`.
    environment: 'node',
  },
});
