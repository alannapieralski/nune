import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { MAX_OUTPUT_BYTES } from '../limits.js';

const GIT_FOLDER_PATH = /[/\\]\.git$/;
const MAIN_BRANCH_REFS = ['origin/HEAD', 'main', 'master'];
const PLAIN_FILE_NAMES = ['-c', 'core.quotePath=false'];
const IGNORE_ERROR_OUTPUT: ['ignore', 'pipe', 'ignore'] = ['ignore', 'pipe', 'ignore'];

/** The trimmed output of a git command, or null when it fails. */
function git(cwd: string, gitArguments: string[]): string | null {
  try {
    const options = {
      cwd,
      encoding: 'utf8' as const,
      maxBuffer: MAX_OUTPUT_BYTES,
      stdio: IGNORE_ERROR_OUTPUT,
    };

    return execFileSync('git', [...PLAIN_FILE_NAMES, ...gitArguments], options).trim();
  } catch {
    return null;
  }
}

function verifyRef(repoRoot: string, ref: string): string | null {
  return git(repoRoot, ['rev-parse', '--verify', '--quiet', ref]);
}

function headCommit(repoRoot: string): string | null {
  return verifyRef(repoRoot, 'HEAD');
}

function isAncestor(repoRoot: string, commit: string): boolean {
  return git(repoRoot, ['merge-base', '--is-ancestor', commit, 'HEAD']) !== null;
}

function gitTopLevel(cwd: string): string | null {
  return git(cwd, ['rev-parse', '--show-toplevel']);
}

/** The main checkout, even from inside a linked worktree. */
function mainRepoRoot(cwd: string): string | null {
  const topLevel = gitTopLevel(cwd);

  if (!topLevel) {
    return null;
  }

  const commonDir = git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);

  if (!commonDir) {
    return topLevel;
  }

  const gitDir = resolve(topLevel, commonDir);

  if (GIT_FOLDER_PATH.test(gitDir)) {
    return dirname(gitDir);
  }

  return topLevel;
}

/** The commit where this branch left the main one. */
function defaultBase(repoRoot: string): string {
  for (const ref of MAIN_BRANCH_REFS) {
    if (verifyRef(repoRoot, ref) === null) {
      continue;
    }

    const base = git(repoRoot, ['merge-base', 'HEAD', ref]);

    if (base) {
      return base;
    }
  }

  return 'HEAD';
}

export {
  defaultBase,
  git,
  gitTopLevel,
  headCommit,
  isAncestor,
  mainRepoRoot,
};
