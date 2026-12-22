import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function git(cwd: string, args: string[]): string | null {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function gitTopLevel(cwd: string): string | null {
  return git(cwd, ['rev-parse', '--show-toplevel']);
}

/** Main repo root, even from inside a linked worktree. */
export function mainRepoRoot(cwd: string): string | null {
  const top = gitTopLevel(cwd);
  if (!top) return null;
  const common = git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (!common) return top;
  const abs = resolve(top, common);
  return abs.endsWith('/.git') || abs.endsWith('\\.git') ? dirname(abs) : top;
}

export const headCommit = (top: string) => git(top, ['rev-parse', '--verify', '--quiet', 'HEAD']);

export const isAncestor = (top: string, commit: string) => git(top, ['merge-base', '--is-ancestor', commit, 'HEAD']) !== null;

function defaultBase(top: string): string {
  for (const ref of ['origin/HEAD', 'main', 'master']) {
    if (git(top, ['rev-parse', '--verify', '--quiet', ref]) !== null) {
      const base = git(top, ['merge-base', 'HEAD', ref]);
      if (base) return base;
    }
  }
  return 'HEAD';
}

export interface AddedLines { has(file: string, line: number): boolean }

export function addedLines(top: string, base = defaultBase(top)): AddedLines {
  const added = new Map<string, Set<number>>();
  let current = new Set<number>();
  const diff = git(top, ['-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', base]);
  if (diff === null) throw new Error(`git diff against ${base} failed`);
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ b/')) added.set(line.slice(6).trimEnd(), (current = new Set()));
    const hunk = line.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
    if (hunk) for (let i = 0; i < Number(hunk[2] ?? 1); i++) current.add(Number(hunk[1]) + i);
  }
  const untracked = new Set((git(top, ['ls-files', '--others', '--exclude-standard']) ?? '').split('\n'));
  return { has: (file, line) => untracked.has(file) || added.get(file)?.has(line) === true };
}

export function changedFiles(top: string, base = defaultBase(top)): string[] {
  const set = new Set<string>();
  const diff = git(top, ['diff', '--name-only', base]);
  const untracked = git(top, ['ls-files', '--others', '--exclude-standard']);
  for (const out of [diff, untracked]) {
    for (const f of (out ?? '').split('\n')) if (f.trim()) set.add(f.trim());
  }
  return [...set].filter((f) => existsSync(resolve(top, f)));
}

/** Filter repo-relative changed files to those under a check's cwd; returns paths relative to that cwd. */
export function filterToCwd(files: string[], cwd: string): string[] {
  const c = cwd.replace(/^\.\/?/, '').replace(/\/+$/, '');
  if (!c) return files;
  return files.filter((f) => f.startsWith(c + '/')).map((f) => f.slice(c.length + 1));
}
