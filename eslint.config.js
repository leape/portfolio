import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import globals from 'globals';

export default defineConfig(
  {
    ignores: [
      'dist/',
      '.astro/',
      'node_modules/',
      'export-portfolio-alt/',
      'test-results/',
      'playwright-report/',
      '.agents/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      'no-console': ['error', { allow: ['error'] }],
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'No dangerouslySetInnerHTML: render content as text.',
        },
      ],
      // No requests to other origins (Requirement 10.4). fetch is only allowed for
      // same-origin paths starting with "/".
      'no-restricted-globals': [
        'error',
        { name: 'XMLHttpRequest', message: 'No network requests to other origins.' },
        { name: 'WebSocket', message: 'No network requests to other origins.' },
      ],
    },
  },
  {
    files: ['scripts/**', 'tests/**', '*.config.*'],
    rules: { 'no-console': 'off' },
  },
);
