import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capEnvelope } from '../../../src/canon/core/report/cap.js';
import { pretty } from '../../../src/canon/core/report/pretty.js';
import { type Envelope } from '../../../src/canon/core/report/report.js';
import { makeTempDir } from '../../support/paths.js';

const FOUR_KILOBYTES = 4096;

function envelope(results: unknown): Envelope {
  return {
    ok: false,
    command: 'check',
    project: 'demo',
    ticket: null,
    summary: 'Checks failed.',
    next: 'Fix them.',
    results,
  };
}

function failedCheck(name: string, sizes: {
  output: number;
  errors: number;
  message: number;
}) {
  return {
    name,
    ok: false,
    output: 'x'.repeat(sizes.output),
    errors: Array.from({
      length: sizes.errors,
    }, (_, line) => ({
      file: 'a.ts',
      line,
      rule: 'r',
      message: 'm'.repeat(sizes.message),
    })),
  };
}

function cap(results: unknown) {
  const text = capEnvelope(envelope(results), makeTempDir());

  expect(Buffer.byteLength(text)).toBeLessThanOrEqual(FOUR_KILOBYTES);

  return JSON.parse(text);
}

describe('capEnvelope', () => {
  it('leaves a small result alone', () => {
    expect(cap([{
      name: 'lint',
      ok: true,
    }])).toEqual(envelope([{
      name: 'lint',
      ok: true,
    }]));
  });

  it('writes the full result to a file when it is too big', () => {
    const results = [failedCheck('lint', {
      output: 5000,
      errors: 1,
      message: 10,
    })];

    const { truncated, fullReport } = cap(results);

    expect(truncated).toBe(true);
    expect(existsSync(fullReport)).toBe(true);
    expect(JSON.parse(readFileSync(fullReport, 'utf8'))).toEqual(envelope(results));
  });

  it('drops raw output first and keeps every error', () => {
    const [check] = cap([failedCheck('lint', {
      output: 5000,
      errors: 10,
      message: 10,
    })]).results;

    expect(check).not.toHaveProperty('output');
    expect(check.errors).toHaveLength(10);
  });

  it('then keeps two errors per check', () => {
    const [check] = cap([failedCheck('lint', {
      output: 0,
      errors: 10,
      message: 1000,
    })]).results;

    expect(check.errors).toHaveLength(2);
  });

  it('then drops the problem lists of a page but keeps every width', () => {
    const long = ['x'.repeat(5000)];

    const problems = {
      consoleErrors: long,
      pageErrors: long,
      failedRequests: long,
      axe: long,
    };

    const { results } = cap([{
      width: 375,
      ok: false,
      ...problems,
    }, {
      width: 1280,
      ok: false,
      ...problems,
    }]);

    expect(results).toEqual([{
      width: 375,
      ok: false,
    }, {
      width: 1280,
      ok: false,
    }]);
  });

  it('then drops the errors but keeps every check', () => {
    const names = ['lint', 'types', 'tests'];

    const { results } = cap(names.map((name) => failedCheck(name, {
      output: 0,
      errors: 2,
      message: 1500,
    })));

    expect(results).toEqual(names.map((name) => ({
      name,
      ok: false,
    })));
  });

  it('then leaves out checks from the end', () => {
    const { results } = cap(Array.from({
      length: 300,
    }, (_, index) => ({
      name: `check-${index}`,
      ok: false,
    })));

    expect(results.length).toBeGreaterThan(50);
    expect(results.length).toBeLessThan(300);
    expect(results[0].name).toBe('check-0');
  });

  it('leaves out a result that is one large value', () => {
    expect(cap({
      stdout: 'x'.repeat(5000),
    }).results).toBeNull();
  });
});

describe('pretty', () => {
  function resultLines(results: unknown) {
    return pretty(envelope(results)).split('\n')
      .slice(1, -1);
  }

  it('marks each result that passed or failed', () => {
    expect(resultLines([{
      name: 'lint',
      ok: false,
    }, {
      width: 375,
      ok: true,
    }])).toEqual(['  FAIL lint', '  ok   375']);
  });

  it('lists results that neither pass nor fail without a verdict', () => {
    expect(resultLines([{
      name: 'clean',
      url: '/clean',
    }, {
      stage: 'implement',
      minutes: 10,
    }])).toEqual(['  -    clean', '  -    implement']);
  });
});
