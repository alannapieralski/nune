import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DrupalProject } from '../../support/drupal_project.js';
import type { TestProject } from '../../support/project.js';

async function startedProject() {
  const project = new DrupalProject();

  await project.nune('start', 'ABC-1');

  return project;
}

describe('nune drush', () => {
  it('passes every argument through, and returns the end of the output', async () => {
    const project = new DrupalProject();

    project.drushAnswers({
      'config:get': {
        stdout: 'one\ntwo\n',
        stderr: 'note',
      },
    });

    const { exitCode, report } = await project.nune('drush', 'config:get', '--format=json', '--pretty', '--help');

    expect(exitCode).toBe(0);

    expect(report.results).toEqual({
      exitCode: 0,
      stdout: 'one\ntwo',
      stderr: 'note',
    });

    expect(project.drushCalls()).toEqual(['config:get --format=json --pretty --help']);
  });

  it('fails when drush fails', async () => {
    const project = new DrupalProject();

    project.drushAnswers({
      cron: {
        exitCode: 7,
        stderr: 'no cron',
      },
    });

    const { exitCode, report } = await project.nune('drush', 'cron');

    expect(exitCode).toBe(1);

    expect(report).toMatchObject({
      summary: 'drush cron failed (exit 7).',
      results: {
        exitCode: 7,
        stderr: 'no cron',
      },
    });
  });

  it.each([
    ['many lines', Array.from({
      length: 100,
    }, (_, index) => `line ${index}`).join('\n')],
    ['one very long line', `start${'"'.repeat(9000)}`],
  ])('says when it cut the output, and saves all of it: %s', async (_, stdout) => {
    const project = await startedProject();

    project.drushAnswers({
      'pm:list': {
        stdout,
      },
    });

    const { report } = await project.nune('drush', 'pm:list');

    expect(report.summary).toBe('drush pm:list finished. Only the end of the output is shown.');

    const [, path] = report.next.split('Full output: ');

    expect(readFileSync(path, 'utf8')).toContain(stdout);
  });

  it('refuses destructive commands before drush runs', async () => {
    const project = new DrupalProject();
    const { exitCode, report } = await project.nune('drush', 'sql:drop', '-y');

    expect(exitCode).toBe(4);
    expect(report.next).toContain('Ask the user');
    expect(project.drushCalls()).toEqual([]);
  });

  it('needs a command', async () => {
    expect(await new DrupalProject().nune('drush')).toMatchObject({
      exitCode: 2,
      report: {
        summary: 'Usage: nune drush <command> [args]',
      },
    });
  });
});

describe('nune seed and unseed', () => {
  it('creates fixtures and removes them again', async () => {
    const project = await startedProject();

    project.writeRun('ABC-1', 'fixtures.yml', 'editor: { type: user, fields: { name: editor } }\nclean: { type: node, bundle: page, fields: { title: Clean } }\n');

    const seeded = await project.nune('seed');

    expect(seeded.exitCode).toBe(0);
    expect(seeded.report.summary).toBe('Created 2 fixtures.');

    expect(seeded.report.results).toMatchObject([{
      name: 'editor',
      url: null,
    }, {
      name: 'clean',
      url: '/clean',
    }]);

    expect(seeded.report.next).toBe('Check one with `nune page @clean`. `nune stop` removes them.');

    expect(await project.nune('unseed')).toMatchObject({
      exitCode: 0,
      report: {
        summary: 'Removed 2 fixtures.',
        results: [],
      },
    });

    expect((await project.nune('unseed')).report.summary).toBe('Removed 0 fixtures.');
  });

  it('reads another file when given one', async () => {
    const project = await startedProject();

    project.write('my-fixtures.yml', 'editor: { type: user, fields: { name: editor } }\n');

    const { report } = await project.nune('seed', 'my-fixtures.yml');

    expect(report).toMatchObject({
      ok: true,
      next: '`nune stop` removes them.',
    });
  });

  it('finds a named file in the run folder', async () => {
    const project = await startedProject();

    project.writeRun('ABC-1', 'demo.yml', 'editor: { type: user, fields: { name: editor } }\n');

    expect((await project.nune('seed', 'demo.yml')).report.summary).toBe('Created 1 fixtures.');
  });

  it('says which fixtures a second seed removed', async () => {
    const project = await startedProject();

    project.writeRun('ABC-1', 'fixtures.yml', 'editor: { type: user, fields: { name: editor } }\n');
    await project.nune('seed');

    expect((await project.nune('seed')).report.summary).toBe('Created 1 fixtures. Removed the 1 seeded before: editor. To have both, put them in one file.');
  });

  it('leaves nothing behind when creating fails', async () => {
    const project = await startedProject();

    project.writeRun('ABC-1', 'fixtures.yml', 'clean: { type: node, bundle: page, fields: { titel: Clean } }\n');

    project.failFixtures({
      failCreate: 'clean has no field titel',
    });

    const { exitCode, report } = await project.nune('seed');

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('Fixtures failed: clean has no field titel. Nothing was left behind.');
    expect((await project.nune('unseed')).report.summary).toBe('Removed 0 fixtures.');
  });

  it('counts what it could not clean up after a failure', async () => {
    const project = await startedProject();

    project.writeRun('ABC-1', 'fixtures.yml', 'clean: { type: node, bundle: page, fields: {} }\n');

    project.failFixtures({
      failCreate: 'broken',
      failRemove: 'locked',
    });

    expect((await project.nune('seed')).report.summary).toBe('Fixtures failed: broken. 1 created items could not be removed.');
    expect((await project.nune('seed')).report.summary).toBe('Could not remove the previous fixtures: locked');

    expect(await project.nune('unseed')).toMatchObject({
      exitCode: 1,
      report: {
        summary: 'Removed 0 fixtures, 1 left: locked.',
        results: [{
          name: 'clean',
        }],
      },
    });
  });

  it('removes a fixture that a later one uses', async () => {
    const project = await startedProject();

    project.writeRun('ABC-1', 'fixtures.yml', 'editor: { type: user, fields: {} }\nclean: { type: node, bundle: page, fields: {} }\n');
    await project.nune('seed');

    project.failFixtures({
      usedBy: {
        editor: 'clean',
      },
    });

    expect((await project.nune('unseed')).report.summary).toBe('Removed 2 fixtures.');
  });

  it('reports a drush crash', async () => {
    const project = await startedProject();

    project.writeRun('ABC-1', 'fixtures.yml', 'clean: { type: node, bundle: page, fields: {} }\n');

    project.drushAnswers({
      'php:script': {
        exitCode: 1,
        stderr: 'no container',
      },
    });

    expect((await project.nune('seed')).report.summary).toBe('Fixtures failed: no container. Nothing was left behind.');
  });

  it('needs an active run and a fixture file', async () => {
    expect((await new DrupalProject().nune('seed')).report.summary).toMatch(/^No active run\. .* so the fixtures can be removed again\.$/);

    const project = await startedProject();

    expect(await project.nune('seed')).toMatchObject({
      exitCode: 2,
      report: {
        summary: `No fixture file at ${project.runDir('ABC-1')}fixtures.yml.`,
      },
    });
  });
});

describe('nune config', () => {
  async function projectWithBaseline() {
    const project = await startedProject();

    project.write('config/sync/site.yml', 'name: Old\n');
    project.commit('config');

    project.setActiveConfig({
      'site.yml': 'name: Old\n',
      'drift.yml': 'a: 1\n',
    });

    const baseline = await project.nune('config', '--baseline');

    expect(baseline).toMatchObject({
      exitCode: 0,
      report: {
        summary: 'Config baseline saved (2 items).',
        results: null,
      },
    });

    return project;
  }

  it('lists only what changed since the baseline, then writes it', async () => {
    const project = await projectWithBaseline();

    project.setActiveConfig({
      'site.yml': 'name: New\n',
      'drift.yml': 'a: 1\n',
    });

    const compared = await project.nune('config');

    expect(compared.exitCode).toBe(1);
    expect(compared.report.summary).toBe('This run changed 1 config items, 1 not in the sync folder.');
    expect(compared.report.next).toBe('Run `nune config --write` to add only these changes to the sync folder.');
    expect(project.read('config/sync/site.yml')).toBe('name: Old\n');

    const written = await project.nune('config', '--write');

    expect(written).toMatchObject({
      exitCode: 0,
      report: {
        summary: 'This run changed 1 config items.',
        next: 'Review the sync folder with git diff.',
      },
    });

    expect(project.read('config/sync/site.yml')).toBe('name: New\n');
    expect(project.has('config/sync/drift.yml')).toBe(false);
  });

  it('asks for a merge by hand when the sync folder says something else', async () => {
    const project = await projectWithBaseline();

    project.write('config/sync/site.yml', 'name: Someone else\n');

    project.setActiveConfig({
      'site.yml': 'name: New\n',
      'drift.yml': 'a: 1\n',
    });

    const { exitCode, report } = await project.nune('config', '--write');

    expect(exitCode).toBe(1);

    expect(report.results).toEqual([{
      name: 'site',
      ok: false,
      change: 'changed',
      state: 'conflict',
    }]);

    expect(report.next).toBe(`Merge site by hand: compare ${project.runDir('ABC-1')}config-before and config-after.`);
  });

  it('reports a failed export', async () => {
    const project = await startedProject();

    project.drushAnswers({
      'config:export': {
        exitCode: 1,
        stderr: 'read only',
      },
    });

    expect(await project.nune('config', '--baseline')).toMatchObject({
      exitCode: 2,
      report: {
        summary: 'drush config:export failed: read only',
      },
    });
  });

  it('explains what is missing', async () => {
    async function summaryOf(project: TestProject, ...args: string[]) {
      return (await project.nune('config', ...args)).report.summary;
    }

    expect(await summaryOf(new DrupalProject())).toBe('No active run. Run `nune start <KEY>` first.');

    const project = await startedProject();

    expect(await summaryOf(project, '--baseline', '--write')).toBe('Use either --baseline or --write, not both.');
    expect(await summaryOf(project)).toMatch(/^No config baseline for this run/);
    await project.nune('config', '--baseline');
    expect(await summaryOf(project)).toBe(`${project.repo}/config/sync does not exist. Set configSync in the project config.`);
  });
});
