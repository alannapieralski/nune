import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { matchProject } from '../src/core/config.js';
import { changedFiles, filterToCwd, mainRepoRoot } from '../src/core/git.js';
import { isAnalyticsHost, isLocalUrl, isSecretPath } from '../src/core/guard.js';
import { CAP, capEnvelope, type Envelope } from '../src/core/output.js';
import { parseErrors, stripAnsi } from '../src/checks/check.js';
import { gitRepo, tmp } from './helpers.js';
import { existsSync, readFileSync } from 'node:fs';

describe('host guard', () => {
  it.each([
    'http://localhost:8080/', 'https://127.0.0.1/x', 'http://[::1]:3000/', 'http://app.localhost/', 'https://site.ddev.site/', 'http://foo.test/',
  ])('allows %s', (u) => expect(isLocalUrl(u)).toBe(true));
  it.each([
    'https://example.com/', 'http://localhost.evil.com/', 'http://evil-localhost/', 'http://10.0.0.1/', 'http://ddev.site.evil.com/', 'not a url',
  ])('refuses %s', (u) => expect(isLocalUrl(u)).toBe(false));
  it('recognises analytics hosts', () => {
    for (const h of ['www.google-analytics.com', 'googletagmanager.com', 'stats.g.doubleclick.net', 'static.hotjar.com', 'connect.facebook.net', 'www.clarity.ms', 'cdn.segment.com'])
      expect(isAnalyticsHost(h)).toBe(true);
    expect(isAnalyticsHost('localhost')).toBe(false);
    expect(isAnalyticsHost('notgoogle-analytics.com')).toBe(false);
  });
  it('flags secret files', () => {
    for (const f of ['.env', 'a/.env.local', 'sites/default/settings.local.php', 'db/backup.sql', 'x.sql.gz']) expect(isSecretPath(f)).toBe(true);
    expect(isSecretPath('src/environment.ts')).toBe(false);
  });
});

describe('config matching', () => {
  it('matches roots including worktrees', () => {
    const repo = gitRepo();
    const real = realpathSync(repo);
    const cfg = { name: 'p', roots: [repo] };
    const other = { name: 'o', roots: ['/nowhere'] };
    expect(matchProject([other, cfg], mainRepoRoot(repo))).toBe(cfg);
    const wt = join(tmp('nune-wt-'), 'wt');
    execFileSync('git', ['worktree', 'add', '-q', '-b', 'feat', wt], { cwd: repo });
    expect(realpathSync(mainRepoRoot(wt)!)).toBe(real);
    expect(matchProject([other, cfg], mainRepoRoot(wt))).toBe(cfg);
    expect(matchProject([other], mainRepoRoot(wt))).toBeNull();
    expect(matchProject([cfg], null)).toBeNull();
  });
  it('expands ~ in roots', () => {
    const cfg = { name: 'h', roots: ['~/'] };
    expect(matchProject([cfg], process.env.HOME ?? '/root')).toBe(cfg);
  });
});

describe('output cap', () => {
  const big = (n: number): Envelope => ({
    ok: false, command: 'check', project: 'p', ticket: null, summary: 'x', next: 'y',
    results: Array.from({ length: n }, (_, i) => ({
      name: `c${i}`, ok: false, output: 'line\n'.repeat(20) + 'x'.repeat(300),
      errors: Array.from({ length: 10 }, (_, j) => ({ file: 'f.ts', line: j, rule: 'r', message: 'm'.repeat(100) })),
    })),
  });
  it('passes small output through', () => {
    const e = { ...big(0) };
    const out = JSON.parse(capEnvelope(e, tmp()));
    expect(out.truncated).toBeUndefined();
  });
  it('truncates and writes the full report', () => {
    const dir = tmp();
    const text = capEnvelope(big(8), dir);
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(CAP);
    const out = JSON.parse(text);
    expect(out.truncated).toBe(true);
    expect(existsSync(out.fullReport)).toBe(true);
    expect(JSON.parse(readFileSync(out.fullReport, 'utf8')).results).toHaveLength(8);
  });
});

describe('changed files', () => {
  it('filters to the check cwd and strips the prefix', () => {
    const files = ['app/src/a.ts', 'app/b.ts', 'other/c.ts', 'root.ts'];
    expect(filterToCwd(files, 'app')).toEqual(['src/a.ts', 'b.ts']);
    expect(filterToCwd(files, './app/')).toEqual(['src/a.ts', 'b.ts']);
    expect(filterToCwd(files, '.')).toEqual(files);
  });
  it('lists modified and untracked files against the merge-base, skipping deleted', () => {
    const repo = gitRepo();
    execFileSync('git', ['checkout', '-q', '-b', 'topic'], { cwd: repo });
    writeFileSync(join(repo, 'README.md'), 'changed\n');
    writeFileSync(join(repo, 'new.ts'), 'x');
    mkdirSync(join(repo, 'sub'));
    writeFileSync(join(repo, 'sub', 'n.ts'), 'x');
    expect(changedFiles(repo).sort()).toEqual(['README.md', 'new.ts', 'sub/n.ts']);
  });
});

describe('error parsing', () => {
  it('parses tsc and eslint output', () => {
    const tsc = 'src/a.ts(3,7): error TS2322: Type string is not assignable to number.';
    expect(parseErrors(tsc)[0]).toMatchObject({ file: 'src/a.ts', line: 3, rule: 'TS2322' });
    const es = '\u001b[4m/r/src/b.js\u001b[24m\n  4:10  error  \'x\' is defined but never used  no-unused-vars\n';
    expect(parseErrors(es)[0]).toMatchObject({ file: '/r/src/b.js', line: 4, rule: 'no-unused-vars' });
    expect(stripAnsi('\u001b[31mred\u001b[0m')).toBe('red');
  });
});
void mkdtempSync;
