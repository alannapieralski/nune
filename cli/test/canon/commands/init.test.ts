import { basename, join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { makeTempDir } from '../../support/paths.js';
import { TestProject } from '../../support/project.js';

async function initialise(files: Record<string, string>) {
  const project = new TestProject();

  for (const [path, content] of Object.entries(files)) {
    project.write(path, content);
  }

  const { exitCode, report } = await project.nune('init', '--name', 'site');

  expect(exitCode).toBe(0);

  expect(report).toMatchObject({
    command: 'init',
    project: 'site',
  });

  return parse(project.readHome('projects/site.yml'));
}

describe('nune init', () => {
  it('turns package scripts into checks', async () => {
    const scripts = {
      lint: 'eslint .',
      'type-check': 'tsc',
      test: 'vitest',
      build: 'vite build',
      dev: 'vite',
    };

    const config = await initialise({
      'package.json': JSON.stringify({
        scripts,
        dependencies: {
          vue: '3',
        },
        devDependencies: {
          vite: '5',
        },
      }),
    });

    expect(config).toMatchObject({
      name: 'site',
      type: 'vue-app',
      pages: {
        home: '/',
      },
    });

    expect(config.checks).toEqual({
      lint: {
        cmd: 'npm run lint',
        cwd: '.',
      },
      typecheck: {
        cmd: 'npm run type-check',
        cwd: '.',
      },
      test: {
        cmd: 'npm run test',
        cwd: '.',
      },
      build: {
        cmd: 'npm run build',
        cwd: '.',
      },
    });
  });

  it.each([
    ['a docroot folder', {
      'docroot/index.php': '',
    }, 'drupal'],
    ['a web/core folder', {
      'web/core/core.php': '',
    }, 'drupal'],
    ['drupal in composer.json', {
      'composer.json': '{"require":{"drupal/core":"11"}}',
    }, 'drupal'],
    ['a package with an entry point', {
      'package.json': '{"main":"index.js"}',
    }, 'npm-package'],
    ['a package with exports', {
      'package.json': '{"exports":"./index.js"}',
    }, 'npm-package'],
    ['vue and vite', {
      'package.json': '{"main":"x.js","dependencies":{"vue":"3","vite":"5"}}',
    }, 'vue-app'],
    ['a package.json that is not valid', {
      'package.json': '{',
    }, 'vue-app'],
    ['nothing to go on', {}, 'vue-app'],
  ])('guesses the type from %s', async (_evidence, files, type) => {
    expect((await initialise(files)).type).toBe(type);
  });

  it.each([
    ['ddev', {
      '.ddev/config.yaml': '',
    }, 'ddev exec', 'ddev exec vendor/bin/phpcs'],
    ['docker compose', {
      'compose.yml': '',
    }, 'docker compose exec -T web', 'docker compose exec -T web vendor/bin/phpcs'],
    ['this machine', {}, '', 'vendor/bin/phpcs'],
  ])('sets a Drupal site up to run on %s', async (_place, files, container, phpcs) => {
    const config = await initialise({
      'docroot/index.php': '',
      ...files,
    });

    expect(config.container).toBe(container);

    expect(config.checks.phpcs).toMatchObject({
      newLinesOnly: true,
    });

    expect(config.checks.phpcs.cmd).toBe(`${phpcs} --standard=Drupal --report=emacs {files}`);
  });

  it('writes no checks when there is nothing to run', async () => {
    expect((await initialise({})).checks).toEqual({});
  });

  it('matches the repository afterwards', async () => {
    const project = new TestProject();

    await project.nune('init', '--name', 'site');
    expect((await project.nune('check')).report.project).toBe('site');
  });

  it('names the project after its folder, in letters a file name can hold', async () => {
    const project = new TestProject();

    expect((await project.nune('init')).report.project).toBe(basename(project.repo));
    expect((await project.nune('init', '--name', 'My site!')).report.project).toBe('My-site-');
  });

  it('only overwrites a config with --force', async () => {
    const project = new TestProject({});
    const refused = await project.nune('init', '--name', 'demo');

    expect(refused.exitCode).toBe(2);
    expect(refused.report.summary).toBe(`${join(project.home, 'projects', 'demo.yml')} already exists. Use --force to overwrite.`);
    expect((await project.nune('init', '--name', 'demo', '--force')).exitCode).toBe(0);
  });

  it('needs a git repository', async () => {
    const { exitCode, report } = await new TestProject().nuneFrom(makeTempDir(), 'init');

    expect(exitCode).toBe(2);
    expect(report.summary).toMatch(/^Not inside a git repository/);
  });
});
