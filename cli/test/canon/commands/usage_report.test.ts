import { describe, expect, it } from 'vitest';
import { TestProject } from '../../support/project.js';

describe('nune usage', () => {
  it('counts tickets, calls and flags per command, and names the unused ones', async () => {
    const project = new TestProject({});

    await project.nune('start', 'ABC-1');
    await project.nune('check', '--changed');
    await project.nune('check', '--only', 'missing');
    await project.nune('stop');
    await project.nune('start', 'ABC-2');
    await project.nune('stop');

    const { exitCode, report } = await project.nune('usage');

    expect(exitCode).toBe(0);
    expect(report.summary).toMatch(/^Tickets: 2\. Used: start on 2 \(2 calls\), .*check on 1 \(2 calls\)\. Never used: .*drush/);

    expect(report.results).toContainEqual({
      name: 'check',
      tickets: 1,
      calls: 2,
      notOk: 1,
      flags: {
        changed: 1,
        only: 1,
      },
    });

    expect((await project.nune('usage', 'ABC-2')).report.summary).toMatch(/^Tickets: 1\. .*Never used: .*check/);
  });

  it('counts nothing outside a run', async () => {
    const project = new TestProject({});

    await project.nune('check');

    expect((await project.nune('usage')).report.summary).toBe('No command use recorded yet.');
  });
});
