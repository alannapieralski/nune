import { describe, expect, it } from 'vitest';
import { DrupalProject } from '../../support/drupal_project.js';
import { TestProject } from '../../support/project.js';

const NODE_FIXTURE = 'clean: { type: node, bundle: page, fields: { title: Clean } }\n';

describe('a ticket run', () => {
  it('is active between start and stop', async () => {
    const project = new TestProject({});

    expect(await project.nune('active')).toMatchObject({
      exitCode: 1,
      report: {
        ticket: null,
        results: {
          active: false,
          ticket: null,
        },
      },
    });

    const started = await project.nune('start', 'ABC-1');

    expect(started).toMatchObject({
      exitCode: 0,
      report: {
        ticket: 'ABC-1',
        results: {
          ticket: 'ABC-1',
          runDir: project.runDir('ABC-1'),
        },
      },
    });

    expect(await project.nune('active')).toMatchObject({
      exitCode: 0,
      report: {
        ticket: 'ABC-1',
        results: {
          active: true,
          ticket: 'ABC-1',
        },
      },
    });

    const stopped = await project.nune('stop');

    expect(stopped).toMatchObject({
      exitCode: 0,
      report: {
        ticket: 'ABC-1',
        summary: 'Run stopped.',
      },
    });

    expect((await project.nune('active')).exitCode).toBe(1);
  });

  it('is not active in a repository without a config', async () => {
    const { exitCode, report } = await new TestProject().nune('active');

    expect(exitCode).toBe(1);

    expect(report).toMatchObject({
      project: null,
      results: {
        active: false,
        ticket: null,
      },
    });

    expect(report.next).toBe('Run `nune init` to set up this repository.');
  });

  it('can be stopped when there is none', async () => {
    expect(await new TestProject({}).nune('stop')).toMatchObject({
      exitCode: 0,
      report: {
        summary: 'No active run.',
      },
    });
  });

  it.each([[[]], [['../evil']], [['..']], [['a b']]])('needs a safe key, not %j', async (key) => {
    const { exitCode, report } = await new TestProject({}).nune('start', ...key);

    expect(exitCode).toBe(2);
    expect(report.summary).toMatch(/^Usage: nune start <KEY>/);
  });

  it('compares with the commit it first started from when it is started again', async () => {
    const project = new TestProject({
      checks: {
        list: {
          cmd: 'ls {files}',
        },
      },
    });

    await project.nune('start', 'ABC-1');
    project.write('early.txt', '');
    project.commit('work');
    await project.nune('stop');
    await project.nune('start', 'ABC-1');
    expect((await project.nune('check', '--changed')).report.results[0].output).toBe('early.txt');
  });

  it('compares with the current commit when the first one is no longer in the branch', async () => {
    const project = new TestProject({
      checks: {
        list: {
          cmd: 'ls {files}',
        },
      },
    });

    project.git('checkout', '-q', '-b', 'old');
    project.write('old.txt', '');
    project.commit('old work');
    await project.nune('start', 'ABC-1');
    project.git('checkout', '-q', 'main');
    await project.nune('start', 'ABC-1');

    expect((await project.nune('check', '--changed')).report.results[0]).toMatchObject({
      skipped: true,
    });
  });

  it('removes its fixtures when it stops', async () => {
    const project = new DrupalProject();

    await project.nune('start', 'ABC-1');
    project.writeRun('ABC-1', 'fixtures.yml', NODE_FIXTURE);
    await project.nune('seed');
    expect((await project.nune('stop')).report.summary).toBe('Run stopped. 1 fixtures removed.');
  });

  it('keeps its fixtures with --keep-fixtures', async () => {
    const project = new DrupalProject();

    await project.nune('start', 'ABC-1');
    project.writeRun('ABC-1', 'fixtures.yml', NODE_FIXTURE);
    await project.nune('seed');
    expect((await project.nune('stop', '--keep-fixtures')).report.summary).toBe('Run stopped.');
    expect(JSON.parse(project.readHome('runs/demo/ABC-1/fixtures.json'))).toHaveLength(1);
  });

  it('says which fixtures it could not remove', async () => {
    const project = new DrupalProject();

    await project.nune('start', 'ABC-1');
    project.writeRun('ABC-1', 'fixtures.yml', NODE_FIXTURE);
    await project.nune('seed');

    project.failFixtures({
      failRemove: 'locked',
    });

    const { exitCode, report } = await project.nune('stop');

    expect(exitCode).toBe(1);
    expect(report.summary).toBe('Run stopped, but 1 fixtures are still on the site: locked');

    expect(report.results).toMatchObject([{
      name: 'clean',
    }]);

    expect(report.next).toBe('Run `nune start ABC-1`, then `nune unseed`.');
    expect((await project.nune('active')).exitCode).toBe(1);
  });
});
