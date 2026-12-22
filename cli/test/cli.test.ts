import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { gitRepo, nune, startFixtureServer, tmp, writeConfig, type Fixture } from './helpers.js';

describe('init, start, active, stop', () => {
  it('runs the lifecycle', async () => {
    const home = tmp();
    const repo = gitRepo();
    writeFileSync(join(repo, 'package.json'), JSON.stringify({ name: 'x', dependencies: { vue: '3' }, devDependencies: { vite: '5' }, scripts: { lint: 'eslint .', test: 'vitest', build: 'vite build', typecheck: 'tsc' } }));

    let r = await nune(['active'], repo, home);
    expect(r.code).toBe(1);

    r = await nune(['check'], repo, home);
    expect(r.code).toBe(2);
    expect(r.json.summary).toContain('nune init');

    r = await nune(['init', '--name', 'demo'], repo, home);
    expect(r.code).toBe(0);
    const yml = readFileSync(join(home, 'projects', 'demo.yml'), 'utf8');
    expect(yml).toContain('type: vue-app');
    expect(yml).toContain('npm run lint');
    expect(yml).toContain('npm run build');
    expect(yml).toContain('# baseUrl');

    r = await nune(['init', '--name', 'demo'], repo, home);
    expect(r.code).toBe(2);
    expect((await nune(['init', '--name', 'demo', '--force'], repo, home)).code).toBe(0);

    r = await nune(['active'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results).toEqual({ active: false, ticket: null });

    r = await nune(['start', 'ABC-1'], repo, home);
    expect(r.code).toBe(0);
    const st = JSON.parse(readFileSync(join(home, 'state', 'demo.json'), 'utf8'));
    expect(st.ticket).toBe('ABC-1');
    expect(st.runDir).toBe(join(home, 'runs', 'demo', 'ABC-1') + '/');
    expect(existsSync(st.runDir)).toBe(true);
    expect((await nune(['start', '../evil'], repo, home)).code).toBe(2);

    r = await nune(['active'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.results).toEqual({ active: true, ticket: 'ABC-1' });
    expect(r.json.ticket).toBe('ABC-1');

    await nune(['start', 'ABC-2'], repo, home);
    await nune(['stage', 'context'], repo, home);
    r = await nune(['stage', 'implement'], repo, home);
    expect(r.json.results.unmarked).toEqual(['research', 'plan', 'gate-1']);
    expect(r.json.summary).toContain('Warning: research, plan, gate-1');

    expect((await nune(['stop'], repo, home)).code).toBe(0);
    expect((await nune(['active'], repo, home)).code).toBe(1);
  });

  it('guesses drupal and npm-package types', async () => {
    const home = tmp();
    const d = gitRepo();
    mkdirSync(join(d, 'docroot'));
    await nune(['init', '--name', 'd'], d, home);
    expect(readFileSync(join(home, 'projects', 'd.yml'), 'utf8')).toContain('type: drupal');
    const p = gitRepo();
    writeFileSync(join(p, 'package.json'), JSON.stringify({ name: 'lib', main: 'index.js' }));
    await nune(['init', '--name', 'p'], p, home);
    expect(readFileSync(join(home, 'projects', 'p.yml'), 'utf8')).toContain('type: npm-package');
  });
});

describe('check', () => {
  it('passes, fails, filters and skips', async () => {
    const home = tmp();
    const repo = gitRepo();
    mkdirSync(join(repo, 'app'));
    writeFileSync(join(repo, 'app', 'ok.txt'), 'x');
    writeConfig(home, 'c', `name: c
roots: ["${repo}"]
checks:
  good: { cmd: "echo fine", cwd: "." }
  bad: { cmd: "echo 'src/a.ts(2,3): error TS1005: oops' ; exit 3", cwd: "." }
  files: { cmd: "ls {files}", cwd: "app" }
  slow: { cmd: "sleep 5", cwd: ".", timeout: 1 }
`);
    let r = await nune(['check', '--only', 'good'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.results[0]).toMatchObject({ name: 'good', ok: true, exitCode: 0 });

    r = await nune(['check', '--only', 'bad'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0]).toMatchObject({ name: 'bad', ok: false, exitCode: 3 });
    expect(r.json.results[0].errors[0]).toMatchObject({ file: 'src/a.ts', line: 2, rule: 'TS1005' });

    r = await nune(['check', '--only', 'slow'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].output).toContain('timed out');

    // untracked file under app is changed
    r = await nune(['check', '--changed', '--only', 'files'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.results[0].output).toContain('ok.txt');

    // commit it: nothing relevant changed vs main, so skipped as ok
    const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, stdio: 'ignore' });
    git('add', '.'); git('commit', '-q', '-m', 'app');
    r = await nune(['check', '--changed', '--only', 'files'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.results[0]).toMatchObject({ ok: true, skipped: true });

    expect((await nune(['check', '--only', 'nope'], repo, home)).code).toBe(2);
  });
});

describe('page', () => {
  let fx: Fixture;
  const home = tmp();
  const repo = gitRepo();
  beforeAll(async () => {
    fx = await startFixtureServer();
    writeConfig(home, 'pg', `name: pg
roots: ["${repo}"]
baseUrl: ${fx.base}
widths: { default: [375, 800], full: [375, 800, 1024] }
pages:
  clean: /clean
  consoleerr: /console-error
  contrast: /low-contrast
  missing: /missing-image
  overflow: /overflow
  layout: /layout
`);
  });
  afterAll(() => { fx.server.close(); });

  it('checks computed CSS in a steps file', async () => {
    const file = join(home, 'css.yml');
    writeFileSync(file, '- expect: { selector: h1, css: { display: block } }\n- expect: { selector: h1, css: { font-size: 1px } }\n');
    const r = await nune(['page', 'clean', '--widths', '800', '--steps', file], repo, home);
    expect(r.json.results[0].steps.passed).toBe(1);
    expect(r.json.results[0].steps.failed.error).toContain('expected "1px"');
  }, 120_000);

  it('passes the clean page with screenshots', async () => {
    const r = await nune(['page', 'clean', '--widths', '375,800', '--ac', 'AC1'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.summary).toContain('[AC1]');
    expect(r.json.results).toHaveLength(2);
    for (const w of r.json.results) {
      expect(w).toMatchObject({ ok: true, status: 200, overflowX: false });
      expect(existsSync(w.screenshot)).toBe(true);
    }
    expect(r.json.results[0].flaky).toBeUndefined();
  }, 120_000);

  it('uses the full widths with --full', async () => {
    const r = await nune(['page', 'clean', '--full'], repo, home);
    expect(r.json.results.map((x: any) => x.width)).toEqual([375, 800, 1024]);
  }, 120_000);

  it('accepts a path', async () => {
    expect((await nune(['page', '/clean', '--widths', '500'], repo, home)).code).toBe(0);
  }, 120_000);

  it('fails on a console error', async () => {
    const r = await nune(['page', 'consoleerr', '--widths', '800'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].consoleErrors.join()).toContain('fixture console error');
  }, 120_000);

  it('fails on low contrast', async () => {
    const r = await nune(['page', 'contrast', '--widths', '800'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].axe.map((a: any) => a.id)).toContain('color-contrast');
  }, 120_000);

  it('fails on a missing image', async () => {
    const r = await nune(['page', 'missing', '--widths', '800'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].failedRequests.join()).toContain('404');
  }, 120_000);

  it('fails on horizontal overflow', async () => {
    const r = await nune(['page', 'overflow', '--widths', '800'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].overflowX).toBe(true);
  }, 120_000);

  it('baseline then compare catches a style change', async () => {
    fx.setLayout(false);
    let r = await nune(['page', 'layout', '--baseline', '--widths', '800'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.results[0].screenshot).toContain('/baseline/');

    r = await nune(['page', 'layout', '--compare', '--widths', '800'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.results[0]).toMatchObject({ changed: false, changedRatio: 0 });

    fx.setLayout(true);
    r = await nune(['page', 'layout', '--compare', '--widths', '800'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].changed).toBe(true);
    expect(r.json.results[0].changedRatio).toBeGreaterThan(0.001);
    expect(existsSync(r.json.results[0].diffImage)).toBe(true);
    fx.setLayout(false);
  }, 240_000);

  it('compare without a baseline is not ok', async () => {
    const r = await nune(['page', '/clean', '--compare', '--widths', '800'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].error).toContain('No baseline');
  }, 120_000);

  it('exits 3 when the site is down', async () => {
    const dead = await new Promise<number>((ok) => {
      const s = createServer().listen(0, '127.0.0.1', () => { const p = (s.address() as AddressInfo).port; s.close(() => ok(p)); });
    });
    const r = await nune(['page', `http://127.0.0.1:${dead}/`, '--widths', '800'], repo, home);
    expect(r.code).toBe(3);
  }, 120_000);

  it('exits 4 for a non-local URL, before any browser work', async () => {
    const r = await nune(['page', 'https://example.com/'], repo, home);
    expect(r.code).toBe(4);
    expect(r.json.ok).toBe(false);
    expect((await nune(['page', 'http://localhost.evil.com/'], repo, home)).code).toBe(4);
  });

  it('exits 4 when a configured page points off-host', async () => {
    const h2 = tmp();
    writeConfig(h2, 'x', `name: x\nroots: ["${repo}"]\nbaseUrl: https://example.org\npages: { home: / }\n`);
    expect((await nune(['page', 'home'], repo, h2)).code).toBe(4);
  });

  it('exits 2 for unknown page names and keeps output within 4 KB', async () => {
    expect((await nune(['page', 'nope'], repo, home)).code).toBe(2);
    const r = await nune(['page', 'contrast', '--full'], repo, home);
    expect(Buffer.byteLength(r.raw)).toBeLessThanOrEqual(4200);
  }, 120_000);
});
