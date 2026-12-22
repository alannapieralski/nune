import stylistic from '@stylistic/eslint-plugin';
import tseslint from 'typescript-eslint';

const EXPAND_WHEN_NOT_EMPTY = {
  minProperties: 1,
  multiline: true,
  consistent: true,
};

const EXPAND_WHEN_MULTILINE = {
  multiline: true,
  consistent: true,
};

const READABILITY_RULES = {
  curly: ['error', 'all'],
  eqeqeq: 'error',
  'func-style': ['error', 'declaration', {
    allowTypeAnnotation: true,
  }],
  'id-length': ['error', {
    min: 2,
    properties: 'never',
    exceptions: ['_'],
  }],
  'max-depth': ['error', 2],
  'no-else-return': 'error',
  'no-inline-comments': 'error',
  'no-ternary': 'error',
  'no-shadow': 'error',
  'one-var': ['error', 'never'],
  'no-restricted-syntax': [
    'error',
    {
      selector: 'ExportNamedDeclaration[declaration]',
      message: 'List exports in one `export { }` block at the bottom of the file.',
    },
  ],
  '@stylistic/comma-dangle': ['error', 'always-multiline'],
  '@stylistic/no-trailing-spaces': 'error',
  '@stylistic/member-delimiter-style': 'error',
  '@stylistic/brace-style': ['error', '1tbs', {
    allowSingleLine: false,
  }],
  '@stylistic/indent': ['error', 2],
  '@stylistic/max-len': ['error', {
    code: 120,
    ignoreStrings: true,
    ignoreTemplateLiterals: true,
    ignoreRegExpLiterals: true,
  }],
  '@stylistic/max-statements-per-line': ['error', {
    max: 1,
  }],
  '@stylistic/newline-per-chained-call': ['error', {
    ignoreChainWithDepth: 2,
  }],
  '@stylistic/object-curly-newline': [
    'error',
    {
      ObjectExpression: EXPAND_WHEN_NOT_EMPTY,
      TSTypeLiteral: EXPAND_WHEN_NOT_EMPTY,
      ObjectPattern: EXPAND_WHEN_MULTILINE,
      ImportDeclaration: EXPAND_WHEN_MULTILINE,
      ExportDeclaration: EXPAND_WHEN_NOT_EMPTY,
    },
  ],
  '@stylistic/object-property-newline': 'error',
  '@stylistic/padding-line-between-statements': [
    'error',
    {
      blankLine: 'always',
      prev: ['const', 'let'],
      next: 'expression',
    },
    {
      blankLine: 'always',
      prev: 'expression',
      next: ['const', 'let'],
    },
    {
      blankLine: 'always',
      prev: ['multiline-const', 'multiline-let', 'multiline-expression'],
      next: '*',
    },
    {
      blankLine: 'always',
      prev: '*',
      next: ['multiline-const', 'multiline-let', 'multiline-expression'],
    },
    {
      blankLine: 'always',
      prev: 'block-like',
      next: '*',
    },
    {
      blankLine: 'always',
      prev: '*',
      next: ['block-like', 'if', 'for', 'try', 'return', 'export'],
    },
  ],
  '@stylistic/quotes': ['error', 'single', {
    avoidEscape: true,
  }],
  '@stylistic/semi': ['error', 'always'],
  '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
  '@typescript-eslint/consistent-type-imports': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
};

/** Keeps each layer from importing the ones built on top of it. */
function layerRule(forbidden, message) {
  return {
    'no-restricted-imports': ['error', {
      patterns: [{
        group: forbidden,
        message,
      }],
    }],
  };
}

export default tseslint.config(
  {
    ignores: ['dist/', 'coverage/'],
  },
  tseslint.configs.recommended,
  {
    plugins: {
      '@stylistic': stylistic,
    },
    rules: READABILITY_RULES,
  },
  {
    files: ['test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    files: ['src/canon/**/*.ts'],
    rules: layerRule(['**/shared/**', '**/stacks/**'], 'Canon knows nothing about shared layers or stacks.'),
  },
  {
    files: ['src/shared/**/*.ts'],
    rules: layerRule(['**/stacks/**'], 'Shared layers know nothing about any one stack.'),
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['**/*.d.ts'],
    rules: {
      'max-lines': ['error', {
        max: 150,
        skipBlankLines: true,
      }],
      'max-lines-per-function': ['error', {
        max: 40,
        skipBlankLines: true,
      }],
      'max-params': ['error', 4],
      'no-magic-numbers': ['error', {
        ignore: [0, 1, -1],
        ignoreArrayIndexes: true,
      }],
    },
  },
  {
    files: ['src/shared/web/steps/obstruction.ts'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
);
