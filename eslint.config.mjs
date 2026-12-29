import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default [
  {
    ignores: ['out/**', 'dist/**', 'release/**', 'node_modules/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'electron',
              message: 'O processo Renderer não pode importar módulos do Electron.',
            },
          ],
          patterns: [
            {
              group: ['electron/*'],
              message: 'O processo Renderer não pode importar módulos do Electron.',
            },
            {
              group: ['node:*'],
              message: 'O processo Renderer não pode importar módulos nativos do Node.js.',
            },
            {
              group: ['@main', '@main/*', '**/main/**'],
              message: 'O processo Renderer não pode importar arquivos do processo Main.',
            },
            {
              group: ['**/preload/**'],
              message: 'O processo Renderer não pode importar arquivos do processo Preload.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'electron',
              message: 'A camada shared não pode importar Electron.',
            },
            {
              name: 'react',
              message: 'A camada shared não pode importar React.',
            },
            {
              name: 'react-dom',
              message: 'A camada shared não pode importar React DOM.',
            },
          ],
          patterns: [
            {
              group: ['electron/*'],
              message: 'A camada shared não pode importar Electron.',
            },
            {
              group: ['react/*', 'react-dom/*'],
              message: 'A camada shared não pode importar React.',
            },
            {
              group: ['@main', '@main/*'],
              message: 'A camada shared não pode importar módulos do processo Main.',
            },
            {
              group: ['@renderer', '@renderer/*'],
              message: 'A camada shared não pode importar módulos do processo Renderer.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'src/main/**/*.ts',
      'src/preload/**/*.ts',
      'electron.vite.config.ts',
      'drizzle.config.ts',
      'vitest.config.ts',
    ],
    languageOptions: {
      globals: globals.node,
    },
  },
];
