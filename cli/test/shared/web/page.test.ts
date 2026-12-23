import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ProjectConfig } from '../../../src/canon/core/project/config_types.js';
import { DrupalProject } from '../../support/drupal_project.js';
import { TestProject } from '../../support/project.js';
import { TestSite, unusedUrl } from '../../support/site.js';

let site: TestSite;

beforeAll(async () => {
  site = await new TestSite().start();
});

afterAll(() => site.stop());

function projectFor(config: Partial<ProjectConfig> = {}) {
  return new TestProject({
    baseUrl: site.url,
    pages: {
      home: '/clean',
    },
    widths: {
      default: [800],
    },
    ...config,
  });
}

async function checkPage(path: string, config: Partial<ProjectConfig> = {}) {
  const { exitCode, report } = await projectFor(config).nune('page', path);

  return {
    exitCode,
    report,
    result: report.results[0],
  };
}

describe('nune page', () => {
  it('passes a clean page, with a screenshot per width', async () => {
    const { exitCode, report } = await projectFor().nune('page', 'home', '--widths', '375,800', '--ac', 'AC1');

    expect(exitCode).toBe(0);
    expect(report.summary).toBe('[AC1] Checked home at 375, 800px: all passed.');
    expect(report.next).toBe('No action needed.');

    for (const result of report.results) {
      expect(result).toMatchObject({
        ok: true,
        status: 200,
        axe: [],
        overflowX: false,
      });

      expect(result).toMatchObject({
        consoleErrors: [],
        pageErrors: [],
        failedRequests: [],
      });

      expect(result).not.toHaveProperty('flaky');
      expect(existsSync(result.screenshot)).toBe(true);
    }
  });

  it.each([
    [[], {
      default: [500],
      full: [500, 900],
    }, [500]],
    [['--full'], {
      default: [500],
      full: [500, 900],
    }, [500, 900]],
    [[], undefined, [375, 1280]],
    [['--full'], undefined, [375, 768, 1024, 1280, 1440]],
  ])('with %j and widths %j checks %j', async (flags, widths, expected) => {
    const { report } = await projectFor({
      widths,
    }).nune('page', '/clean', ...flags);

    expect(report.results.map((result: {
      width: number;
    }) => result.width)).toEqual(expected);
  });

  it('fails on a console error', async () => {
    const { exitCode, report, result } = await checkPage('/console-error');

    expect(exitCode).toBe(1);
    expect(report.summary).toBe('Checked /console-error at 800px: 1 of 1 widths failed: console errors.');
    expect(report.next).toBe('Open the failing screenshot or diffImage, fix, rerun.');
    expect(result.consoleErrors).toEqual(['fixture console error']);
  });

  it('fails on a script error', async () => {
    const { exitCode, result } = await checkPage('/script-error');

    expect(exitCode).toBe(1);
    expect(result.pageErrors).toEqual(['fixture script error']);
  });

  it('counts the errors a project ignores, without failing', async () => {
    const { exitCode, result } = await checkPage('/console-error', {
      ignoreErrors: ['fixture console'],
    });

    expect(exitCode).toBe(0);

    expect(result).toMatchObject({
      consoleErrors: [],
      ignored: 1,
    });
  });

  it('fails on low contrast', async () => {
    const { exitCode, result } = await checkPage('/low-contrast');

    expect(exitCode).toBe(1);

    expect(result.axe).toMatchObject([{
      id: 'color-contrast',
      impact: 'serious',
      count: 1,
      targets: ['p'],
    }]);
  });

  it('fails on a missing image', async () => {
    const { exitCode, result } = await checkPage('/missing-image');

    expect(exitCode).toBe(1);
    expect(result.failedRequests.join()).toMatch(/^404 GET http/);
    expect(result.consoleErrors).toEqual([]);
  });

  it('fails on sideways overflow', async () => {
    const { exitCode, result } = await checkPage('/overflow');

    expect(exitCode).toBe(1);
    expect(result.overflowX).toBe(true);
  });

  it('fails on a page that does not exist', async () => {
    const { exitCode, result } = await checkPage('/nowhere');

    expect(exitCode).toBe(1);
    expect(result.status).toBe(404);
  });

  it('marks a page that passes on the second try as flaky', async () => {
    const { exitCode, report, result } = await checkPage('/flaky');

    expect(exitCode).toBe(0);
    expect(report.summary).toBe('Checked /flaky at 800px: all passed (flaky on first try).');
    expect(result.flaky).toBe(true);
  });

  it('blocks analytics silently, and reports a blocked form post to another host', async () => {
    const { exitCode, result } = await checkPage('/off-site');

    expect(exitCode).toBe(1);
    expect(result.failedRequests).toHaveLength(1);
    expect(result.failedRequests[0]).toMatch(/^net::ERR_BLOCKED_BY_CLIENT\S* POST https:\/\/api\.example\.com\/orders$/);
  });

  it('lets a page open sockets to the local site only, and registers no service worker', async () => {
    const { result } = await checkPage('/sockets');

    expect(result.pageErrors).toEqual([]);

    expect(site.socketHosts).toContain('127.0.0.1');
    expect(site.socketHosts).not.toContain('0.0.0.0');
    expect(site.requestedPaths).not.toContain('/worker.js');
  });

  it('exits 3 when the site is down', async () => {
    const url = await unusedUrl();
    const { exitCode, report } = await projectFor().nune('page', url);

    expect(exitCode).toBe(3);

    expect(report).toMatchObject({
      summary: `Site not reachable at ${url}. Start it, then retry.`,
      next: 'Start the local site, then rerun.',
    });
  });

  it('exits 4 for another host', async () => {
    expect(await projectFor().nune('page', 'https://example.com/')).toMatchObject({
      exitCode: 4,
      report: {
        next: 'Use a local URL only.',
      },
    });
  });

  it.each([
    [[], /^Usage: nune page </],
    [['nope'], /^Unknown page "nope"/],
    [['home', '--baseline', '--compare'], /^Use either --baseline or --compare, not both\.$/],
    [['home', '--widths', '375,wide'], /^--widths needs numbers between 200 and 4000/],
    [['home', '--widths', '100'], /^--widths needs numbers/],
    [['home', '--tolerance', '1'], /^--tolerance is a share of pixels/],
    [['home', '--steps', 'missing.yml'], /^No steps file at .*\/_adhoc\/missing\.yml\.$/],
  ])('exits 2 for %j', async (args, summary) => {
    const { exitCode, report } = await projectFor().nune('page', ...args);

    expect(exitCode).toBe(2);
    expect(report.summary).toMatch(summary);
  });
});

describe('nune page --as', () => {
  function drupalProject(login: object) {
    const project = new DrupalProject({
      baseUrl: site.url,
      widths: {
        default: [800],
      },
    });

    project.drushAnswers({
      'user:login': login,
    });

    return project;
  }

  it('opens the page as that user', async () => {
    expect((await checkPage('/account')).result.status).toBe(403);

    const { exitCode, report } = await drupalProject({
      stdout: `${site.url}/login\n`,
    }).nune('page', '/account', '--as', 'editor');

    expect(exitCode).toBe(0);
    expect(report.results[0].screenshot).toMatch(/account--as-editor-800\.png$/);
  });

  it('logs in as a user fixture by its fixture name', async () => {
    const project = drupalProject({
      stdout: `${site.url}/login\n`,
    });

    await project.nune('start', 'ABC-1');
    project.writeRun('ABC-1', 'fixtures.yml', 'editor: { type: user, fields: { name: someone-else } }\n');
    await project.nune('seed');
    await project.nune('page', '/account', '--as', 'editor');

    expect(project.drushCalls().at(-1)).toContain('user:login --uid=1 ');
  });

  it.each([
    ['drush fails', {
      exitCode: 1,
      stderr: 'no such user',
    }, 2, 'No login link for "editor": no such user'],
    ['the link is on another host', {
      stdout: 'https://example.com/login',
    }, 4, 'Refused: the login link is not on a local host.'],
  ])('refuses when %s', async (_problem, login, expectedExit, summary) => {
    expect(await drupalProject(login).nune('page', '/account', '--as', 'editor')).toMatchObject({
      exitCode: expectedExit,
      report: {
        summary,
      },
    });
  });

  it('refuses when the link starts no session', async () => {
    const { exitCode, report } = await drupalProject({
      stdout: `${site.url}/clean`,
    }).nune('page', '/account', '--as', 'editor');

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('Logging in as "editor" did not start a session.');
  });
});

it('nune page @fixture opens a seeded page', async () => {
  const project = new DrupalProject({
    baseUrl: site.url,
    widths: {
      default: [800],
    },
  });

  await project.nune('start', 'ABC-1');
  project.writeRun('ABC-1', 'fixtures.yml', 'clean: { type: node, bundle: page, fields: { title: Clean } }\n');
  await project.nune('seed');

  const { exitCode, report } = await project.nune('page', '@clean');

  expect(exitCode).toBe(0);
  expect(report.results[0].screenshot).toBe(`${project.runDir('ABC-1')}screens/clean-800.png`);
});
