import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function git(cwd: string, args: string[]): string | null {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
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

export function changedFiles(top: string): string[] {
  const set = new Set<string>();
  let base: string | null = null;
  for (const ref of ['origin/HEAD', 'main', 'master']) {
    if (git(top, ['rev-parse', '--verify', '--quiet', ref]) !== null) {
      base = git(top, ['merge-base', 'HEAD', ref]);
      if (base) break;
    }
  }
  const diff = git(top, ['diff', '--name-only', ...(base ? [base] : ['HEAD'])]);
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
