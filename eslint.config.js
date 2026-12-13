import js from '@eslint/js';
import globals from 'globals';

/**
 * ESLint flat config for JavaScript configuration files.
 * TypeScript/TSX source files in `src/` are linted with `oxlint` (native TS 7.0 support)
 * and type-checked with `tsc --noEmit`.
 */
export default [
  {
    ignores: ['dist', 'node_modules', 'public', 'dev-dist', 'src/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
        ...globals.es2022,
      },
    },
  },
];
