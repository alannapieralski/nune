import { describe, expect, it } from 'vitest';
import { TestProject } from '../../support/project.js';

describe('nune stage', () => {
  it('warns when planning stages were skipped before implementing', async () => {
    const project = new TestProject({});

    await project.nune('start', 'ABC-1');
    await project.nune('stage', 'context');

    const { exitCode, report } = await project.nune('stage', 'implement');

    expect(exitCode).toBe(0);

    expect(report.results).toEqual({
      stage: 'implement',
      unmarked: ['research', 'plan', 'gate-1'],
    });

    expect(report.summary).toBe('Stage implement started. Warning: research, plan, gate-1 never marked, so their time is counted under another stage.');
  });

  it('needs an active run', async () => {
    const { exitCode, report } = await new TestProject({}).nune('stage', 'plan');

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('No active run. Run `nune start <KEY>` first.');
  });

  it.each([[[]], [['Plan']], [['stopped']]])('refuses %j as a stage name', async (stage) => {
    const project = new TestProject({});

    await project.nune('start', 'ABC-1');

    const { exitCode, report } = await project.nune('stage', ...stage);

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('Usage: nune stage <name> (lower case letters, digits and -)');
  });
});

describe('nune times', () => {
  function log(ticket: string, minutes: number, isStopped: boolean) {
    const stamps = [
      {
        stage: 'start',
        at: '2026-01-01T09:00:00Z',
      },
      {
        stage: 'implement',
        at: '2026-01-01T09:02:00Z',
      },
      {
        stage: 'review',
        at: new Date(Date.parse('2026-01-01T09:02:00Z') + minutes * 60_000).toISOString(),
      },
    ];

    if (isStopped) {
      stamps.push({
        stage: 'stopped',
        at: '2026-01-01T12:00:00Z',
      });
    }

    return JSON.stringify({
      ticket,
      stamps,
    });
  }

  it('shows minutes per stage beside the average of finished runs', async () => {
    const project = new TestProject({});

    project.writeRun('ABC-1', 'run.json', log('ABC-1', 10, true));
    project.writeRun('ABC-2', 'run.json', log('ABC-2', 25, true));
    project.writeRun('ABC-3', 'run.json', log('ABC-3', 90, false));

    const { exitCode, report } = await project.nune('times', 'ABC-1');

    expect(exitCode).toBe(0);
    expect(report.summary).toBe('ABC-1 took 180 minutes over 3 stages, waiting included.');

    expect(report.results).toEqual([
      {
        stage: 'start',
        minutes: 2,
        averageMinutes: 2,
        runs: 2,
      },
      {
        stage: 'implement',
        minutes: 10,
        averageMinutes: 17.5,
        runs: 2,
      },
      {
        stage: 'review',
        minutes: 168,
        averageMinutes: 160.5,
        runs: 2,
      },
    ]);
  });

  it('uses the active run when no key is given', async () => {
    const project = new TestProject({});

    await project.nune('start', 'ABC-1');
    await project.nune('stage', 'context');

    const { report } = await project.nune('times');

    expect(report.results.map((time: {
      stage: string;
    }) => time.stage)).toEqual(['start', 'context']);
  });

  it('counts a run in the average once it is stopped', async () => {
    const project = new TestProject({});

    await project.nune('start', 'ABC-1');
    await project.nune('stop');
    await project.nune('start', 'ABC-2');

    const { report } = await project.nune('times');

    expect(report.results).toMatchObject([{
      stage: 'start',
      runs: 2,
    }]);
  });

  it('says when a ticket has no times', async () => {
    expect(await new TestProject({}).nune('times', 'ABC-9')).toMatchObject({
      exitCode: 0,
      report: {
        summary: 'No times recorded for ABC-9.',
        results: [],
      },
    });
  });

  it.each([[[]], [['../x']], [['..']]])('refuses %j without an active run', async (key) => {
    const { exitCode, report } = await new TestProject({}).nune('times', ...key);

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('Usage: nune times [KEY], or start a run first.');
  });
});
