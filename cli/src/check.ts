import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import type { CheckDef } from './config.js';
import { changedFiles, filterToCwd } from './git.js';
import { isSecretPath } from './guard.js';

export interface CheckError { file: string; line: number; rule: string; message: string }
export interface CheckResult {
  name: string; ok: boolean; skipped?: boolean; durationMs: number; exitCode: number | null;
  output: string; errors: CheckError[];
}

const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007]*\u0007/g;
export const stripAnsi = (s: string) => s.replace(ANSI, '');
export const lastLines = (s: string, n = 20) => stripAnsi(s).replace(/\s+$/, '').split('\n').slice(-n).join('\n');

export const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

export function parseErrors(text: string): CheckError[] {
  const out: CheckError[] = [];
  const t = stripAnsi(text);
  let file = '';
  for (const raw of t.split('\n')) {
    const line = raw.replace(/\r$/, '');
    let m: RegExpMatchArray | null;
    // tsc: file(12,5): error TS2322: message
    if ((m = line.match(/^(.+?)\((\d+),\d+\):\s+error\s+(TS\d+):\s+(.*)$/))) {
      out.push({ file: m[1], line: +m[2], rule: m[3], message: m[4] });
    } else if ((m = line.match(/^(.+?):(\d+):\d+\s+-\s+error\s+(TS\d+):\s+(.*)$/))) {
      out.push({ file: m[1], line: +m[2], rule: m[3], message: m[4] });
    } else if ((m = line.match(/^\s+(\d+):\d+\s+(?:error|warning)\s+(.*?)\s{2,}([@\w/.-]+)\s*$/))) {
      // eslint stylish
      out.push({ file, line: +m[1], rule: m[3], message: m[2] });
    } else if ((m = line.match(/^\s+(\d+):\d+\s+(?:error|warning)\s+(.*)$/))) {
      out.push({ file, line: +m[1], rule: '', message: m[2] });
    } else if ((m = line.match(/^\s*(?:FAIL|❯)\s+(\S+\.[cm]?[jt]sx?)(?:\s+>\s+(.*))?$/))) {
      // vitest
      out.push({ file: m[1], line: 0, rule: 'vitest', message: (m[2] ?? 'test file failed').slice(0, 200) });
    } else if (/^(\/|[A-Za-z]:\\|\.\/)?[^\s:]+\.[cm]?[jt]sx?$|\.vue$/.test(line.trim()) && !line.startsWith(' ')) {
      file = line.trim();
    }
    if (out.length >= 10) break;
  }
  return out.slice(0, 10).map((e) => ({ ...e, message: e.message.slice(0, 200) }));
}

function run(cmd: string, cwd: string, timeoutS: number): Promise<{ code: number | null; out: string; timedOut: boolean }> {
  return new Promise((res) => {
    const child = spawn(cmd, { cwd, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FORCE_COLOR: '0', CI: '1' } });
    let out = '';
    const add = (d: Buffer) => { out += d.toString(); if (out.length > 400_000) out = out.slice(-200_000); };
    child.stdout.on('data', add);
    child.stderr.on('data', add);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { process.kill(-child.pid!, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
    }, timeoutS * 1000);
    child.on('close', (code) => { clearTimeout(timer); res({ code, out, timedOut }); });
    child.on('error', (e) => { clearTimeout(timer); res({ code: 127, out: String(e), timedOut: false }); });
  });
}

export async function runChecks(
  repoRoot: string,
  checks: Record<string, CheckDef>,
  opts: { changed: boolean; only?: string[] },
): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const changed = opts.changed ? changedFiles(repoRoot) : [];
  for (const [name, def] of Object.entries(checks)) {
    if (opts.only && !opts.only.includes(name)) continue;
    const cwdRel = def.cwd ?? '.';
    const cwd = resolve(repoRoot, cwdRel);
    let cmd = def.cmd;
    const start = Date.now();
    if (opts.changed && cmd.includes('{files}')) {
      const files = filterToCwd(changed, cwdRel).filter((f) => !isSecretPath(f));
      if (files.length === 0) {
        results.push({ name, ok: true, skipped: true, durationMs: 0, exitCode: null, output: 'skipped: no relevant changed files', errors: [] });
        continue;
      }
      cmd = cmd.split('{files}').join(files.map(shellQuote).join(' '));
    } else if (cmd.includes('{files}')) {
      cmd = cmd.split('{files}').join('.');
    }
    const r = await run(cmd, cwd, def.timeout ?? 300);
    const output = lastLines(r.out) + (r.timedOut ? `\n[timed out after ${def.timeout ?? 300}s]` : '');
    results.push({
      name, ok: r.code === 0 && !r.timedOut, durationMs: Date.now() - start, exitCode: r.code,
      output, errors: r.code === 0 ? [] : parseErrors(r.out),
    });
  }
  return results;
}
