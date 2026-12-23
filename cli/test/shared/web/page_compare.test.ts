import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ProjectConfig } from '../../../src/canon/core/project/config_types.js';
import { TestProject } from '../../support/project.js';
import { TestSite } from '../../support/site.js';

let site: TestSite;

beforeEach(async () => {
  site = await new TestSite().start();
});

afterEach(() => site.stop());

function projectFor(config: Partial<ProjectConfig> = {}) {
  return new TestProject({
    baseUrl: site.url,
    widths: {
      default: [800],
    },
    ...config,
  });
}

async function compareAfterRedesign(...flags: string[]) {
  const project = projectFor();

  await project.nune('page', '/layout', '--baseline');
  site.isRedesigned = true;

  const { exitCode, report } = await project.nune('page', '/layout', '--compare', ...flags);

  return {
    exitCode,
    report,
    result: report.results[0],
  };
}

describe('nune page --baseline', () => {
  it('names the widths that already have problems', async () => {
    const { exitCode, report } = await projectFor().nune('page', '/overflow', '--baseline');

    expect(exitCode).toBe(0);
    expect(report.summary).toBe('Baseline saved /overflow at 800px: loaded, but already has problems at 800px: sideways scroll.');
  });
});

describe('nune page --compare', () => {
  it('passes when nothing changed', async () => {
    const project = projectFor();
    const baseline = await project.nune('page', '/layout', '--baseline');

    expect(baseline.exitCode).toBe(0);
    expect(baseline.report.summary).toBe('Baseline saved /layout at 800px: no problems.');
    expect(baseline.report.next).toBe('Make the change, then rerun with --compare.');

    const { exitCode, report } = await project.nune('page', '/layout', '--compare');

    expect(exitCode).toBe(0);
    expect(report.summary).toBe('Compared /layout at 800px: all passed.');

    expect(report.results[0]).toMatchObject({
      changed: false,
      changedRatio: 0,
      baseline: baseline.report.results[0].screenshot,
    });

    expect(report.results[0]).not.toHaveProperty('diffImage');
  });

  it('fails on a visual change, even when the page height differs', async () => {
    const { exitCode, result } = await compareAfterRedesign();

    expect(exitCode).toBe(1);
    expect(result.changed).toBe(true);
    expect(result.changedRatio).toBeGreaterThan(0.1);
    expect(result.changedRatio).toBeLessThan(1);
    expect(existsSync(result.diffImage)).toBe(true);
  });

  it('allows a change within the tolerance, and still shows it', async () => {
    const { exitCode, result } = await compareAfterRedesign('--tolerance', '0.9');

    expect(exitCode).toBe(0);
    expect(result.changed).toBe(false);
    expect(existsSync(result.diffImage)).toBe(true);
  });

  it.each([
    ['in the project config', {
      mask: ['#random'],
    }, []],
    ['on the command line', {}, ['--mask', '.unused, #random']],
  ])('leaves out parts masked %s', async (_place, config, flags) => {
    const project = projectFor({
      tolerance: 0,
      ...config,
    });

    await project.nune('page', '/random', '--baseline', ...flags);
    expect((await project.nune('page', '/random', '--compare', ...flags)).report.results[0].changedRatio).toBe(0);
  });

  it('notices the same parts when they are not masked', async () => {
    const project = projectFor({
      tolerance: 0,
    });

    await project.nune('page', '/random', '--baseline');
    expect((await project.nune('page', '/random', '--compare')).report.results[0].changed).toBe(true);
  });

  it('does not fail on accessibility problems that were already in the baseline', async () => {
    const project = projectFor();

    expect((await project.nune('page', '/low-contrast', '--baseline')).exitCode).toBe(0);

    const { exitCode, report } = await project.nune('page', '/low-contrast', '--compare');

    expect(exitCode).toBe(0);

    expect(report.results[0]).toMatchObject({
      axe: [],
      axeKnown: 1,
    });
  });

  it('fails without a baseline', async () => {
    const { exitCode, report } = await projectFor().nune('page', '/clean', '--compare');

    expect(exitCode).toBe(1);
    expect(report.results[0].error).toMatch(/^No baseline at .*\/baseline\/clean-800\.png\. Run with --baseline first\.$/);
  });

  it('does not save a baseline for a page that is broken', async () => {
    const { exitCode } = await projectFor().nune('page', '/nowhere', '--baseline');

    expect(exitCode).toBe(1);
  });

  it.each([
    ['there is no earlier screenshot', false],
    ['an earlier screenshot is left over', true],
  ])('reports no comparison when the page cannot be captured and %s', async (_case, hasEarlierScreenshot) => {
    const project = projectFor();

    await project.nune('page', '/layout', '--baseline');

    if (hasEarlierScreenshot) {
      await project.nune('page', '/layout', '--compare');
    }

    site.isBroken = true;

    const { exitCode, report } = await project.nune('page', '/layout', '--compare');

    expect(exitCode).toBe(1);
    expect(report.results[0].error).toContain('ERR_EMPTY_RESPONSE');
    expect(report.results[0]).not.toHaveProperty('changed');
  });
});
