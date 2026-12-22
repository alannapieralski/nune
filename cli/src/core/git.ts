import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export type AddedLines = { has: (file: string, line: number) => boolean };

const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
const NEW_FILE_PREFIX = '+++ b/';
const HUNK_HEADER = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/;

function git(cwd: string, args: string[]): string | null {
  try {
    const stdio: ['ignore', 'pipe', 'ignore'] = ['ignore', 'pipe', 'ignore'];
    return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: MAX_OUTPUT_BYTES, stdio }).trim();
  } catch {
    return null;
  }
}

const verifyRef = (repoRoot: string, ref: string) => git(repoRoot, ['rev-parse', '--verify', '--quiet', ref]);

export const headCommit = (repoRoot: string) => verifyRef(repoRoot, 'HEAD');

export const isAncestor = (repoRoot: string, commit: string) =>
  git(repoRoot, ['merge-base', '--is-ancestor', commit, 'HEAD']) !== null;

export const gitTopLevel = (cwd: string) => git(cwd, ['rev-parse', '--show-toplevel']);

/** The main checkout, even from inside a linked worktree. */
export function mainRepoRoot(cwd: string): string | null {
  const topLevel = gitTopLevel(cwd);
  if (!topLevel) return null;
  const commonDir = git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (!commonDir) return topLevel;
  const gitDir = resolve(topLevel, commonDir);
  return /[/\\]\.git$/.test(gitDir) ? dirname(gitDir) : topLevel;
}

/** The commit where this branch left the main one. */
function defaultBase(repoRoot: string): string {
  for (const ref of ['origin/HEAD', 'main', 'master']) {
    const base = verifyRef(repoRoot, ref) === null ? null : git(repoRoot, ['merge-base', 'HEAD', ref]);
    if (base) return base;
  }
  return 'HEAD';
}

const untrackedFiles = (repoRoot: string) =>
  (git(repoRoot, ['ls-files', '--others', '--exclude-standard']) ?? '').split('\n');

function parseAddedLines(diff: string): Map<string, Set<number>> {
  const linesByFile = new Map<string, Set<number>>();
  let currentLines = new Set<number>();
  for (const line of diff.split('\n')) {
    if (line.startsWith(NEW_FILE_PREFIX)) {
      currentLines = new Set();
      linesByFile.set(line.slice(NEW_FILE_PREFIX.length).trimEnd(), currentLines);
    }
    const [isHunk, firstLine, lineCount = 1] = HUNK_HEADER.exec(line) ?? [];
    if (!isHunk) continue;
    for (let offset = 0; offset < Number(lineCount); offset++) currentLines.add(Number(firstLine) + offset);
  }
  return linesByFile;
}

export function addedLines(repoRoot: string, base = defaultBase(repoRoot)): AddedLines {
  const diff = git(repoRoot, [
    '-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', base,
  ]);
  if (diff === null) throw new Error(`git diff against ${base} failed`);
  const linesByFile = parseAddedLines(diff);
  const untracked = new Set(untrackedFiles(repoRoot));
  return { has: (file, line) => untracked.has(file) || linesByFile.get(file)?.has(line) === true };
}

export function changedFiles(repoRoot: string, base = defaultBase(repoRoot)): string[] {
  const edited = (git(repoRoot, ['diff', '--name-only', base]) ?? '').split('\n');
  const files = [...edited, ...untrackedFiles(repoRoot)].map((file) => file.trim()).filter(Boolean);
  return [...new Set(files)].filter((file) => existsSync(resolve(repoRoot, file)));
}

/** The files under a folder of the repository, relative to that folder. */
export function filterToCwd(files: string[], cwd: string): string[] {
  const folder = cwd.replace(/^\.\/?/, '').replace(/\/+$/, '');
  if (!folder) return files;
  return files.filter((file) => file.startsWith(`${folder}/`)).map((file) => file.slice(folder.length + 1));
}
