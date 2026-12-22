import { describe, expect, it } from 'vitest';
import { makeTempDir } from '../../support/paths.js';
import { TestProject } from '../../support/project.js';

const FAILING_CHECK = {
  checks: {
    lint: {
      cmd: 'exit 1',
    },
    build: {
      cmd: 'true',
    },
  },
};

describe('nune', () => {
  it.each([[[]], [['help']], [['check', '--help']]])('explains itself for %j', async (args) => {
    const { exitCode, report } = await new TestProject({}).nune(...args);

    expect(exitCode).toBe(2);
    expect(report.summary).toMatch(/^Usage: nune init \| start <KEY>/);
  });

  it.each(['deploy', 'constructor'])('refuses the unknown command %s', async (command) => {
    const { exitCode, report } = await new TestProject({}).nune(command);

    expect(exitCode).toBe(2);

    expect(report).toMatchObject({
      ok: false,
      command,
      project: null,
    });

    expect(report.summary).toContain(`Unknown command "${command}"`);
  });

  it.each([[['check', '--only']], [['--only', '--changed', 'check']]])('reports a flag without its value for %j', async (args) => {
    const { exitCode, report } = await new TestProject({}).nune(...args);

    expect(exitCode).toBe(2);

    expect(report).toEqual({
      ok: false,
      command: 'check',
      project: null,
      ticket: null,
      summary: '--only needs a value',
      results: null,
      next: 'Fix the usage or config, then rerun.',
    });
  });

  it('points to nune init when no project matches', async () => {
    const { exitCode, report } = await new TestProject().nune('check');

    expect(exitCode).toBe(2);
    expect(report.summary).toContain('No project config matches');
    expect(report.next).toBe('Run `nune init` in the repository.');
  });

  it('works from a folder that is not a repository only as far as saying so', async () => {
    const folder = makeTempDir();
    const { exitCode, report } = await new TestProject({}).nuneFrom(folder, 'check');

    expect(exitCode).toBe(2);
    expect(report.summary).toContain(`No project config matches ${folder}.`);
  });

  it('names the config file that is not valid YAML', async () => {
    const project = new TestProject({});

    project.writeHome('projects/broken.yml', 'name: [');

    const { exitCode, report } = await project.nune('check');

    expect(exitCode).toBe(2);
    expect(report.summary).toContain('broken.yml');
    expect(report.next).toBe('Fix the usage or config, then rerun.');
  });

  it('skips empty config files and names a project after its file', async () => {
    const project = new TestProject();

    project.writeHome('projects/a-empty.yml', '');
    project.writeHome('projects/notes.md', 'not a config');
    project.writeHome('projects/unnamed.yml', `roots: ["${project.repo}"]\n`);
    expect((await project.nune('check')).report.project).toBe('unnamed');
  });

  it('exits 1 and says so when something unexpected goes wrong', async () => {
    const project = new TestProject({
      container: '',
    });

    await project.nune('start', 'ABC-1');
    project.writeRun('ABC-1', 'fixtures.json', 'not json');

    const { exitCode, report } = await project.nune('unseed');

    expect(exitCode).toBe(1);

    expect(report).toMatchObject({
      ok: false,
      command: 'unseed',
      project: 'demo',
      ticket: 'ABC-1',
      results: null,
    });

    expect(report.summary).toMatch(/^Unexpected error: /);
  });

  it('keeps the JSON within 4 KB and saves the rest', async () => {
    const project = new TestProject({
      checks: {
        noisy: {
          cmd: 'node -e \'console.log("x".repeat(9000))\'',
        },
      },
    });

    const { report, stdout } = await project.nune('check');

    expect(Buffer.byteLength(stdout)).toBeLessThanOrEqual(4097);
    expect(report.fullReport).toContain('/runs/demo/_adhoc/report-check-');
  });

  describe('--pretty', () => {
    it('prints short text with a line per result', async () => {
      const { exitCode, stdout } = await new TestProject(FAILING_CHECK).nune('check', '--pretty');

      expect(exitCode).toBe(1);

      expect(stdout).toBe([
        'FAIL check: 1 of 2 checks failed: lint.',
        '  FAIL lint',
        '  ok   build',
        'next: Fix lint, then rerun `nune check --only lint`.',
        '',
      ].join('\n'));
    });

    it('also applies when a flag has no value', async () => {
      const { exitCode, stdout } = await new TestProject({}).nune('check', '--only', '--pretty');

      expect(exitCode).toBe(2);
      expect(stdout).toBe('FAIL check: --only needs a value\nnext: Fix the usage or config, then rerun.\n');
    });

    it('works anywhere in the command', async () => {
      const { stdout } = await new TestProject({}).nune('--pretty', 'active');

      expect(stdout).toBe('FAIL active: No active run.\nnext: Run `nune start <KEY>`.\n');
    });
  });
});
