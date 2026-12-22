import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseErrors } from '../src/checks/check.js';
import { compareConfig } from '../src/backends/drupal/configsync.js';
import { assertSafeDrush, checkEnv } from '../src/backends/drupal/drupal.js';
import { parseFixtures } from '../src/backends/drupal/fixtures.js';
import { lintText, rulesFor } from '../src/checks/lint.js';
import { stageMinutes } from '../src/core/state.js';
import { parseSteps } from '../src/browser/steps.js';
import { gitRepo, nune, startFixtureServer, tmp, writeConfig, type Fixture } from './helpers.js';

const git = (repo: string, ...args: string[]) => execFileSync('git', args, { cwd: repo, stdio: 'ignore' });

describe('house rules', () => {
  const rules = rulesFor({ name: 'd', roots: [], type: 'drupal' });
  const found = (text: string, file = 'a.html.twig') => lintText(text, file, rules, () => true).map((e) => `${e.rule}:${e.line}`);
  it.each([
    ["{% include 'a.twig' with {\n  a: 1,\n} %}", 'twig-include-only:1'],
    ["{% set a = x ? 'b' : y ? 'c' : 'd' %}", 'twig-nested-ternary:1'],
    ["{% set a = x ? (y ? 'c' : 'd') : 'e' %}", 'twig-nested-ternary:1'],
    ['\n{{ node.field_date.value }}', 'twig-raw-field-value:2'],
    ['{% if any_has_value([a]) %}', 'twig-deprecated-helper:1'],
    ['{{ content.field_a|field_value }}', 'twig-deprecated-helper:1'],
    ['<p class="text-[#ff0000]">', 'raw-hex-class:1'],
  ])('flags %s', (text, expected) => expect(found(text)).toEqual([expected]));
  it.each([
    "{% include 'a.twig' with { a: 1 } only %}",
    "{% set classes = [a ? 'x', b ? 'y' : 'z', c ? 'w'] %}",
    "{% set a = b ?? c ? 'x' : 'y' %}",
    '{{ content.field_date }}{% if node.field_date.value %}{% endif %}',
    '{{ content.field_a|field_display_value }}',
  ])('accepts %s', (text) => expect(found(text)).toEqual([]));
  it('only reports new lines', () => {
    expect(lintText('{{ dump(a) }}\n{{ dump(b) }}', 'a.twig', rules, (l) => l === 2).map((e) => e.line)).toEqual([2]);
  });
});

describe('config compare', () => {
  const setup = (files: { before?: string; after?: string; sync?: string }) => {
    const root = tmp();
    for (const dir of ['before', 'after', 'sync'] as const) {
      mkdirSync(join(root, 'run', dir), { recursive: true });
      if (files[dir] !== undefined) writeFileSync(join(root, 'run', dir, 'x.yml'), files[dir]!);
    }
    const at = (dir: string) => join(root, 'run', dir);
    return { sync: join(at('sync'), 'x.yml'), run: (write = false) => compareConfig(at('before'), at('after'), at('sync'), write) };
  };
  const lines = (...changes: Record<number, string>[]) => Array.from({ length: 12 }, (_, i) => Object.assign({}, ...changes)[i] ?? `k${i}: v`).join('\n') + '\n';

  it('ignores drift that was there before the run', () => {
    expect(setup({ before: lines({ 1: 'drift: 1' }), after: lines({ 1: 'drift: 1' }), sync: lines() }).run()).toEqual([]);
  });
  it('writes only the change made by the run, leaving drift out', () => {
    const c = setup({ before: lines({ 1: 'drift: 1' }), after: lines({ 1: 'drift: 1' }, { 9: 'mine: 1' }), sync: lines() });
    expect(c.run()).toMatchObject([{ change: 'changed', state: 'not exported', ok: false }]);
    expect(c.run(true)).toMatchObject([{ state: 'written', ok: true }]);
    expect(readFileSync(c.sync, 'utf8')).toBe(lines({ 9: 'mine: 1' }));
    expect(c.run()).toMatchObject([{ state: 'in sync folder', ok: true }]);
  });
  it('reports a conflict and leaves the file alone', () => {
    const c = setup({ before: lines({ 5: 'drift: 1' }), after: lines({ 5: 'mine: 1' }), sync: lines() });
    expect(c.run(true)).toMatchObject([{ state: 'conflict', ok: false }]);
    expect(readFileSync(c.sync, 'utf8')).toBe(lines());
  });
  it('adds and deletes', () => {
    const added = setup({ after: 'a: 1\n' });
    expect(added.run(true)).toMatchObject([{ change: 'added', state: 'written' }]);
    expect(readFileSync(added.sync, 'utf8')).toBe('a: 1\n');
    const deleted = setup({ before: 'a: 1\n', sync: 'a: 1\n' });
    expect(deleted.run(true)).toMatchObject([{ change: 'deleted', state: 'written' }]);
    expect(existsSync(deleted.sync)).toBe(false);
  });
});

describe('parsing and guards', () => {
  it('refuses destructive or remote drush commands', () => {
    for (const args of [['sql:drop'], ['-y', 'sql-drop'], ['@prod', 'status'], ['sql:sync', '@a', '@b'], ['site:install']]) expect(() => assertSafeDrush(args)).toThrow(/Refused/);
    expect(() => assertSafeDrush(['config:status', '--format=json'])).not.toThrow();
  });
  it('rejects bad steps and fixtures', () => {
    expect(() => parseSteps('- clik: a')).toThrow(/Step 1/);
    expect(() => parseSteps('- expect: { selector: a, visble: true }')).toThrow(/Step 1/);
    expect(() => parseSteps('click: a')).toThrow(/list/);
    expect(() => parseFixtures('a: { type: node }')).toThrow(/fields/);
  });
  it('reads phpcs emacs output', () => {
    expect(parseErrors('/var/www/html/a/b.php:12:3: error - Missing docblock (Drupal.X)')[0]).toMatchObject({ file: '/var/www/html/a/b.php', line: 12, rule: 'phpcs' });
  });
  it('adds up stages and leaves out stopped time', () => {
    const at = (m: number) => new Date(m * 60_000).toISOString();
    const stamps = [['start', 0], ['implement', 5], ['stopped', 15], ['implement', 100], ['stopped', 101]].map(([stage, m]) => ({ stage: stage as string, at: at(m as number) }));
    expect([...stageMinutes(stamps)]).toEqual([['start', 5], ['implement', 11]]);
  });
});

describe('broken site', () => {
  it('fails a 200 page that holds a PHP fatal error', async () => {
    const server = createServer((_, res) => res.end("<br />\n<b>Fatal error</b>:  Uncaught Error: Failed opening required 'autoload_runtime.php'"));
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const [site] = await checkEnv({ name: 'd', roots: [], baseUrl, container: '' }, tmp());
    server.close();
    expect(site).toMatchObject({ name: 'site', ok: false });
    expect(site.detail).toContain('Fatal error:  Uncaught Error');
  });

  it('fails when installed packages differ from composer.lock', async () => {
    const root = tmp();
    mkdirSync(join(root, 'vendor', 'composer'), { recursive: true });
    const write = (file: string, data: object) => writeFileSync(join(root, file), JSON.stringify(data));
    const core = (version: string) => ({ name: 'drupal/core', version });
    write('composer.lock', { packages: [core('11.4.0')], 'packages-dev': [{ name: 'a/dev', version: '1.0.0' }] });
    const packages = async () => (await checkEnv({ name: 'd', roots: [], baseUrl: 'http://127.0.0.1:1', container: '' }, root)).find((c) => c.name === 'packages');
    write('vendor/composer/installed.json', { dev: false, packages: [core('11.3.0')] });
    expect(await packages()).toMatchObject({ ok: false, detail: expect.stringContaining('drupal/core 11.3.0, lock has 11.4.0') });
    write('vendor/composer/installed.json', { dev: false, packages: [core('11.4.0')] });
    expect(await packages()).toMatchObject({ ok: true });
  });
});

describe('page steps and drupal commands', () => {
  let fx: Fixture;
  const home = tmp();
  const repo = gitRepo();
  const drushLog = join(home, 'drush.log');
  const runDir = join(home, 'runs', 'dr', 'ABC-1');

  beforeAll(async () => {
    fx = await startFixtureServer();
    mkdirSync(join(repo, 'vendor', 'bin'), { recursive: true });
    const drush = join(repo, 'vendor', 'bin', 'drush');
    writeFileSync(drush, `#!/bin/sh
echo "$@" >> ${drushLog}
case "$1" in
  status) echo '{"bootstrap":"Successful","drupal-version":"11"}' ;;
  config:status) echo '{"a.b":{"state":"Different"}}' ;;
  search-api:status) echo '{"site":{"id":"site","indexed":2,"total":9}}' ;;
  php:script) in=$(cat)
    case "$in" in
      *NUNE_REMOVED*) echo 'NUNE_REMOVED:{"uuid":"u1"}' ;;
      *) echo 'NUNE_CREATED:{"name":"clean","type":"node","id":"1","uuid":"u1","url":null}'; echo 'NUNE_URL:{"name":"clean","url":"/clean"}'; [ -f ${home}/broken ] && echo 'NUNE_ERROR:{"message":"no such field"}' || echo 'NUNE_DONE:{}' ;;
    esac ;;
esac
`);
    chmodSync(drush, 0o755);
    writeFileSync(join(repo, '.gitignore'), 'vendor\n');
    git(repo, 'add', '.'); git(repo, 'commit', '-q', '-m', 'drush');
    writeConfig(home, 'dr', `name: dr
roots: ["${repo}"]
type: drupal
baseUrl: ${fx.base}
container: ""
exclude: [scaffold/]
ignoreErrors: ["fixture console error"]
pages: { panel: /panel, contrast: /low-contrast, consoleerr: /console-error, layout: /layout }
checks:
  sniff: { cmd: "printf 'src/a.php:1:1: error - old\\\\nsrc/a.php:2:1: error - new\\\\n'; exit 1", ext: [php], newLinesOnly: true }
`);
    await nune(['start', 'ABC-1'], repo, home);
  });
  afterAll(() => { fx.server.close(); });

  const steps = (name: string, body: string) => writeFileSync(join(runDir, name), body);

  it('drives a page and checks state', async () => {
    steps('ok.yml', `- type: { into: "#q", text: dance }
- expect: { selector: "#q", value: dance, focused: true }
- expect: { selector: "#overlay", visible: false }
- click: "#open"
- expect: { selector: "#open", attr: { aria-expanded: "true" } }
- expect: { selector: "#overlay .tall", visible: true, text: Results }
`);
    const r = await nune(['page', 'panel', '--steps', 'ok.yml', '--widths', '800'], repo, home);
    expect(r.json.results[0].steps).toEqual({ passed: 6, total: 6 });
    expect(r.code).toBe(0);
  });

  it('catches a clipped link that counts as visible', async () => {
    steps('clipped.yml', `- click: "#open"
- expect: { selector: "#cta", visible: true }
- expect: { selector: "#cta", reachable: true }
`);
    const r = await nune(['page', 'panel', '--steps', 'clipped.yml', '--widths', '800'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results[0].steps).toMatchObject({ passed: 2, failed: { step: 3 } });
    expect(r.json.next).toContain('covered or clipped');
  });

  it('does not follow a link off the local site', async () => {
    steps('away.yml', '- click: "#away"\n- wait: 300\n- expect: { url: example.com }\n');
    const r = await nune(['page', 'panel', '--steps', 'away.yml', '--widths', '800'], repo, home);
    expect(r.json.results[0].steps.failed.step).toBe(3);
  });

  it('separates known accessibility problems and ignored errors', async () => {
    expect((await nune(['page', 'contrast', '--baseline', '--widths', '800'], repo, home)).code).toBe(0);
    const r = await nune(['page', 'contrast', '--compare', '--widths', '800'], repo, home);
    expect(r.code).toBe(0);
    expect(r.json.results[0]).toMatchObject({ axe: [], axeKnown: 1 });
    const e = await nune(['page', 'consoleerr', '--widths', '800'], repo, home);
    expect(e.code).toBe(0);
    expect(e.json.results[0].ignored).toBe(1);
  });

  it('compares pages of different heights, with tolerance and masks', async () => {
    fx.setLayout(false);
    const page = (...a: string[]) => nune(['page', 'layout', '--widths', '800', ...a], repo, home);
    await page('--baseline');
    fx.setLayout(true);
    const r = await page('--compare');
    expect(r.json.results[0].changedRatio).toBeLessThan(1);
    expect(existsSync(r.json.results[0].diffImage)).toBe(true);
    expect((await page('--compare', '--tolerance', '0.9')).code).toBe(0);
    fx.setLayout(false);
  });

  it('reports the environment', async () => {
    const r = await nune(['env'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results.map((c: any) => [c.name, c.ok])).toEqual([['site', true], ['drush', true], ['updates', true], ['config', false], ['search:site', false]]);
  });

  it('refuses to import config over a run with a config baseline', async () => {
    mkdirSync(join(runDir, 'config-before'), { recursive: true });
    expect((await nune(['env', '--fix'], repo, home)).code).toBe(2);
    expect(readFileSync(drushLog, 'utf8')).not.toContain('config:import');
  });

  it('checks only new lines', async () => {
    mkdirSync(join(repo, 'src'));
    writeFileSync(join(repo, 'src', 'a.php'), 'one\n');
    writeFileSync(join(repo, 'src', 'b.twig'), "{% include 'old.twig' %}\n");
    git(repo, 'add', '.'); git(repo, 'commit', '-q', '-m', 'before the ticket');
    await nune(['stop'], repo, home);
    await nune(['start', 'ABC-2'], repo, home);
    writeFileSync(join(repo, 'src', 'a.php'), 'one\ntwo\n');
    writeFileSync(join(repo, 'src', 'b.twig'), "{% include 'old.twig' %}\n{% include 'new.twig' %}\n");
    mkdirSync(join(repo, 'scaffold'));
    writeFileSync(join(repo, 'scaffold', 'c.twig'), "{% include 'new.twig' %}\n");
    const r = await nune(['check', '--changed'], repo, home);
    expect(r.code).toBe(1);
    expect(r.json.results.map((c: any) => [c.name, c.errors.map((e: any) => `${e.file}:${e.line}`)])).toEqual([
      ['house-rules', ['src/b.twig:2']], ['sniff', ['src/a.php:2']],
    ]);
  });

  it('seeds, opens and removes fixtures, and cleans up after a failure', async () => {
    const run2 = join(home, 'runs', 'dr', 'ABC-2');
    writeFileSync(join(run2, 'fixtures.yml'), 'clean: { type: node, bundle: page, fields: { title: Clean } }\n');
    expect((await nune(['seed'], repo, home)).code).toBe(0);
    expect((await nune(['page', '@clean', '--widths', '800'], repo, home)).code).toBe(0);
    writeFileSync(join(home, 'broken'), '');
    const bad = await nune(['seed'], repo, home);
    expect(bad.code).toBe(2);
    expect(bad.json.summary).toContain('no such field');
    expect(JSON.parse(readFileSync(join(run2, 'fixtures.json'), 'utf8'))).toEqual([]);
    await nune(['stage', 'implement'], repo, home);
    const times = await nune(['times'], repo, home);
    expect(times.json.results.map((t: any) => t.stage)).toEqual(['start', 'implement']);
  });

  it('passes flags through to drush and refuses unsafe ones', async () => {
    expect((await nune(['drush', 'config:status', '--format=json', '--pretty'], repo, home)).code).toBe(0);
    expect(readFileSync(drushLog, 'utf8')).toContain('config:status --format=json --pretty');
    expect((await nune(['drush', 'sql:drop', '-y'], repo, home)).code).toBe(4);
  });
});
