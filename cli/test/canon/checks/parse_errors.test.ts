import { describe, expect, it } from 'vitest';
import { parseErrors } from '../../../src/canon/checks/errors/parse_errors.js';
import { lastLines } from '../../../src/canon/core/text/text.js';

describe('parseErrors', () => {
  it.each([
    ['tsc', 'src/a.ts(3,7): error TS2322: Not assignable.', {
      file: 'src/a.ts',
      line: 3,
      rule: 'TS2322',
      message: 'Not assignable.',
    }],
    ['tsc --pretty', 'src/a.ts:3:7 - error TS2322: Not assignable.', {
      file: 'src/a.ts',
      line: 3,
      rule: 'TS2322',
      message: 'Not assignable.',
    }],
    ['phpcs emacs', '/var/www/a.php:12:3: error - Missing docblock (Drupal.X)', {
      file: '/var/www/a.php',
      line: 12,
      rule: 'phpcs',
      message: 'Missing docblock (Drupal.X)',
    }],
    ['vitest', ' FAIL  test/a.test.ts > adds numbers', {
      file: 'test/a.test.ts',
      line: 0,
      rule: 'vitest',
      message: 'adds numbers',
    }],
    ['vitest file', ' ❯ test/a.test.ts', {
      file: 'test/a.test.ts',
      line: 0,
      rule: 'vitest',
      message: 'test file failed',
    }],
  ])('reads %s output', (_tool, output, expected) => {
    expect(parseErrors(output)).toEqual([expected]);
  });

  it('reads eslint output, taking the file from the heading above', () => {
    const output = [
      '\u001b[4m/repo/src/b.js\u001b[24m',
      "  4:10  error  'x' is defined but never used  no-unused-vars",
      '  9:1  warning  Parsing trouble',
      '',
      '/repo/src/c.vue',
      '  1:1  error  Missing key  vue/require-v-for-key',
    ].join('\r\n');

    expect(parseErrors(output)).toEqual([
      {
        file: '/repo/src/b.js',
        line: 4,
        rule: 'no-unused-vars',
        message: "'x' is defined but never used",
      },
      {
        file: '/repo/src/b.js',
        line: 9,
        rule: '',
        message: 'Parsing trouble',
      },
      {
        file: '/repo/src/c.vue',
        line: 1,
        rule: 'vue/require-v-for-key',
        message: 'Missing key',
      },
    ]);
  });

  it('does not take prose ending in .vue for a file name', () => {
    const output = ['src/a.js', 'see the file App.vue', '  1:1  error  Broken  no-x'].join('\n');

    expect(parseErrors(output)[0]?.file).toBe('src/a.js');
  });

  it('ignores lines that are not errors', () => {
    expect(parseErrors('Compiling...\n42 files\n✖ 3 problems')).toEqual([]);
  });

  it('stops at ten errors unless told otherwise, and shortens long messages', () => {
    const output = `src/a.ts(1,1): error TS1: ${'m'.repeat(300)}\n`.repeat(12);

    expect(parseErrors(output)).toHaveLength(10);
    expect(parseErrors(output, Infinity)).toHaveLength(12);
    expect(parseErrors(output)[0]?.message).toHaveLength(200);
  });
});

describe('terminal text', () => {
  it('removes colours and links', () => {
    expect(lastLines('\u001b[31mred\u001b[0m \u001b]8;;http://a\u0007link')).toBe('red link');
  });

  it('keeps the last lines, without trailing blank ones', () => {
    expect(lastLines('one\ntwo\nthree\n\n', 2)).toBe('two\nthree');
  });
});
