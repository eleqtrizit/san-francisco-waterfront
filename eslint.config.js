import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import local from './eslint-rules/index.js';

export default tseslint.config(
  {ignores: ['dist/', 'node_modules/', 'public/', 'scripts/disabled-imports/']},
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [...tseslint.configs.recommended],
    plugins: {'react-hooks': reactHooks, local},
    languageOptions: {globals: globals.browser},
    rules: {
      ...reactHooks.configs.recommended.rules,
      'local/no-math-random': 'error',
    },
  },
  {
    // Pre-existing findings in mirrored files; fix upstream, then promote to error.
    rules: {
      'no-empty': 'warn',
      'no-useless-escape': 'warn',
    },
  },
  {files: ['**/*.{ts,tsx}'], rules: {'@typescript-eslint/no-unused-vars': 'warn'}},
  {
    files: ['**/*.{js,mjs}'],
    rules: {'no-unused-vars': 'warn'},
    languageOptions: {globals: {...globals.node, ...globals.browser}},
  },
);
