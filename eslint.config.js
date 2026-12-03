/**
 * FILE: eslint.config.js
 * PURPOSE: Lint rules (flat config). Catches bugs, unsafe patterns and accessibility mistakes.
 * USED BY: `npm run lint`.
 */
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

export default tseslint.config(
  {
    // Build output and disposable folders are never linted.
    ignores: ['dist', 'dist-*', '.tmp/**', 'test-results', 'playwright-report', 'coverage', 'node_modules'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'no-eval': 'error',
      'no-new-func': 'error',
      // dangerouslySetInnerHTML can inject raw HTML, so it is banned.
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'dangerouslySetInnerHTML is not allowed.',
        },
      ],
    },
  },
  {
    // Rule AC-G9: only src/data may import the JSON data files (everything else uses dataSource).
    files: ['**/*.{ts,tsx,js,mjs}'],
    ignores: ['src/data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/data/json/**'],
              message: 'Read data only through src/data/dataSource.ts.',
            },
          ],
        },
      ],
    },
  },
  {
    // Scripts and tests run in Node and may print to the terminal on purpose.
    files: ['scripts/**', 'tests/**', '*.config.{ts,js}'],
    rules: { 'no-console': 'off' },
  },
);
