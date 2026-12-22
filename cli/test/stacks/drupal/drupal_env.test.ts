import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DrupalProject } from '../../support/drupal_project.js';
import { TestProject } from '../../support/project.js';
import { TestSite, unusedUrl } from '../../support/site.js';

type Check = {
  name: string;
  ok: boolean;
  detail: string;
  fix?: string;
};

function namesAndResults(checks: Check[]) {
  return checks.map(({ name, ok }) => [name, ok]);
}

const COMPOSER_LOCK = {
  packages: [{
    name: 'drupal/core',
    version: '11.4.0',
  }, {
    name: 'a/dev',
    version: 'dev-main',
    source: {
      reference: 'abc',
    },
  }],
  'packages-dev': [{
    name: 'b/tool',
    version: '1.0.0',
  }],
};

describe('nune env', () => {
  let site: TestSite;

  beforeAll(async () => {
    site = await new TestSite().start();
  });

  afterAll(() => site.stop());

  function healthyProject() {
    return new DrupalProject({
      baseUrl: `${site.url}/clean`,
    });
  }

  it('passes for a site that is ready', async () => {
    const { exitCode, report } = await healthyProject().nune('env');

    expect(exitCode).toBe(0);
    expect(report.summary).toBe('The local site is ready.');
    expect(namesAndResults(report.results)).toEqual([['site', true], ['drush', true], ['updates', true], ['config', true]]);
  });

  it('lists everything that is out of date, with the fix', async () => {
    const project = healthyProject();

    const drifted = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((name) => [name, {
      state: 'Different',
    }]));

    project.drushAnswers({
      'updatedb:status': {
        stdout: '{"node_update_1":{}}',
      },
      'config:status': {
        stdout: JSON.stringify(drifted),
      },
      'search-api:status': {
        stdout: '{"1":{"id":"main","indexed":2,"total":9},"2":{"id":"done","indexed":"9","total":"9"}}',
      },
    });

    const { exitCode, report } = await project.nune('env');

    expect(exitCode).toBe(1);

    expect(report.results.slice(2)).toEqual([
      {
        name: 'updates',
        ok: false,
        detail: '1 database updates pending',
        fix: 'nune env --fix',
      },
      {
        name: 'config',
        ok: false,
        detail: '6 config items differ from sync: a, b, c, d, e, ...',
        fix: 'nune env --fix (imports sync, discards unexported config)',
      },
      {
        name: 'search:main',
        ok: false,
        detail: '2 of 9 items indexed',
        fix: 'nune env --fix',
      },
      {
        name: 'search:done',
        ok: true,
        detail: '9 of 9 items indexed',
      },
    ]);

    expect(report.next).toBe('nune env --fix');
  });

  it('reports drush answers it cannot use', async () => {
    const project = healthyProject();

    project.drushAnswers({
      'updatedb:status': {
        exitCode: 1,
        stderr: 'warning\nno database\n',
      },
      'config:status': {
        stdout: 'oops',
      },
    });

    const { report } = await project.nune('env');

    expect(report.results.slice(2)).toEqual([
      {
        name: 'updates',
        ok: false,
        detail: 'no database',
      },
      {
        name: 'config',
        ok: false,
        detail: 'drush did not return JSON',
      },
    ]);
  });

  it('exits 3 when Drupal does not boot', async () => {
    const project = healthyProject();

    project.drushAnswers({
      status: {
        exitCode: 1,
      },
    });

    const { exitCode, report } = await project.nune('env');

    expect(exitCode).toBe(3);

    expect(report.results.at(-1)).toMatchObject({
      name: 'drush',
      ok: false,
      detail: 'Drupal did not boot: exit 1',
    });
  });

  it('exits 3 when the container command does not exist', async () => {
    const { exitCode, report } = await new TestProject({
      baseUrl: `${site.url}/clean`,
      container: 'no-such-command',
    }).nune('env');

    expect(exitCode).toBe(3);
    expect(report.results.at(-1).detail).toContain('no-such-command');
  });

  it('exits 3 when the site is down', async () => {
    const baseUrl = await unusedUrl();

    const { exitCode, report } = await new DrupalProject({
      baseUrl,
    }).nune('env');

    expect(exitCode).toBe(3);

    expect(report.results[0]).toEqual({
      name: 'site',
      ok: false,
      detail: `${baseUrl} is not reachable`,
      fix: 'Start the local site',
    });
  });

  it('needs a local baseUrl and a container', async () => {
    expect(await new TestProject({
      container: '',
    }).nune('env')).toMatchObject({
      exitCode: 2,
      report: {
        summary: 'No baseUrl in the project config.',
      },
    });

    expect((await new TestProject({
      container: '',
      baseUrl: 'https://example.com',
    }).nune('env')).exitCode).toBe(4);

    const { exitCode, report } = await new TestProject({
      baseUrl: site.url,
    }).nune('env');

    expect(exitCode).toBe(2);
    expect(report.summary).toMatch(/^No container in the project config/);
  });

  describe('installed packages', () => {
    async function checkPackages(installed: object | null) {
      const project = healthyProject();

      project.write('composer.lock', JSON.stringify(COMPOSER_LOCK));

      if (installed) {
        project.write('vendor/composer/installed.json', JSON.stringify(installed));
      }

      const { report } = await project.nune('env');

      return report.results.find((check: Check) => check.name === 'packages');
    }

    it('match composer.lock, without dev packages on a --no-dev install', async () => {
      expect(await checkPackages({
        dev: false,
        packages: COMPOSER_LOCK.packages,
      })).toEqual({
        name: 'packages',
        ok: true,
        detail: '2 packages match composer.lock',
      });
    });

    it('fail when a version, a dev commit or a package differs', async () => {
      const packages = [{
        name: 'drupal/core',
        version: '11.3.0',
      }, {
        name: 'a/dev',
        version: 'dev-main',
        source: {
          reference: 'old',
        },
      }];

      expect(await checkPackages({
        dev: true,
        packages,
      })).toMatchObject({
        ok: false,
        detail: '3 packages differ from composer.lock: drupal/core 11.3.0, lock has 11.4.0; a/dev dev-main#old, lock has dev-main#abc; b/tool missing, lock has 1.0.0',
        fix: 'Run composer install in the container, then drush cr',
      });
    });

    it('fail when they cannot be read', async () => {
      expect((await checkPackages(null)).detail).toMatch(/^Cannot read vendor\/composer\/installed.json: /);
    });
  });

  describe('a site that answers with an error', () => {
    let brokenSite: Server;

    let answer = {
      status: 200,
      body: '',
    };

    let baseUrl = '';

    beforeAll(async () => {
      brokenSite = createServer((_request, response) => response.writeHead(answer.status).end(answer.body));

      await new Promise<void>((ready) => {
        brokenSite.listen(0, '127.0.0.1', ready);
      });

      baseUrl = `http://127.0.0.1:${(brokenSite.address() as AddressInfo).port}`;
    });

    afterAll(() => {
      brokenSite.close();
    });

    it.each([
      ['a PHP fatal error behind a 200', 200, "<br />\n<b>Fatal error</b>:  Uncaught Error: no 'autoload.php'", "returned 200: Fatal error:  Uncaught Error: no 'autoload.php'"],
      ['a server error', 500, 'Sorry', 'returned 500'],
    ])('fails for %s', async (_problem, status, body, detail) => {
      answer = {
        status,
        body,
      };

      const { exitCode, report } = await new DrupalProject({
        baseUrl,
      }).nune('env');

      expect(exitCode).toBe(3);

      expect(report.results[0]).toMatchObject({
        ok: false,
        detail: `${baseUrl} ${detail}`,
        fix: 'Run composer install in the container, then read the site log',
      });
    });
  });
});

describe('nune env --fix', () => {
  let site: TestSite;

  beforeAll(async () => {
    site = await new TestSite().start();
  });

  afterAll(() => site.stop());

  function repairs(project: DrupalProject) {
    return project.drushCalls().filter((call) => !call.includes('status'));
  }

  it('updates the database, imports config and rebuilds caches before checking', async () => {
    const project = new DrupalProject({
      baseUrl: `${site.url}/clean`,
    });

    expect((await project.nune('env', '--fix')).exitCode).toBe(0);
    expect(repairs(project)).toEqual(['updatedb -y', 'config:import -y', 'cache:rebuild']);
  });

  it('also indexes content on a site with search', async () => {
    const project = new DrupalProject({
      baseUrl: `${site.url}/clean`,
    });

    project.drushAnswers({
      'search-api:status': {
        stdout: '{"1":{"id":"main","indexed":9,"total":9}}',
      },
    });

    await project.nune('env', '--fix');
    expect(repairs(project)).toContain('search-api:index');
  });

  it('stops at the first step that fails', async () => {
    const project = new DrupalProject({
      baseUrl: `${site.url}/clean`,
    });

    project.drushAnswers({
      'config:import': {
        exitCode: 1,
        stderr: 'uuid mismatch',
      },
    });

    const { exitCode, report } = await project.nune('env', '--fix');

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('drush config:import -y failed: uuid mismatch');
    expect(repairs(project)).not.toContain('cache:rebuild');
  });

  it('refuses to import over a run that has a config baseline', async () => {
    const project = new DrupalProject({
      baseUrl: site.url,
    });

    await project.nune('start', 'ABC-1');
    project.writeRun('ABC-1', 'config-before/a.yml', '');
    expect((await project.nune('env', '--fix')).exitCode).toBe(2);
    expect(repairs(project)).toEqual([]);
  });
});
