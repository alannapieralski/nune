import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../../src/parent/core/args.js';
import { UsageError } from '../../../src/parent/core/errors.js';

describe('parseArgs', () => {
  it('separates positional arguments from flags', () => {
    expect(parseArgs(['page', '/news', '--full'])).toEqual({
      positional: ['page', '/news'],
      flags: {
        full: true,
      },
    });
  });

  it('reads a value after a flag that takes one', () => {
    expect(parseArgs(['check', '--only', 'eslint', '--changed'])).toEqual({
      positional: ['check'],
      flags: {
        only: 'eslint',
        changed: true,
      },
    });
  });

  it('reads a value after an equals sign, keeping later equals signs', () => {
    expect(parseArgs(['--mask=[data-x=1]']).flags).toEqual({
      mask: '[data-x=1]',
    });
  });

  it.each([[['--only']], [['--only', '--changed']]])('refuses %j, where the value is missing', (argv) => {
    expect(() => parseArgs(argv)).toThrow(new UsageError('--only needs a value'));
  });
});
