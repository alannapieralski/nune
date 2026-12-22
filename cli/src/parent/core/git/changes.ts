import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defaultBase, git } from './git.js';
import { TRAILING_SLASHES } from '../text/text.js';

type AddedLines = {
  has: (file: string, line: number) => boolean
};

const NEW_FILE_PREFIX = '+++ b/';
const HUNK_HEADER = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/;
const CURRENT_FOLDER_PREFIX = /^\.\/?/;
const DIFF_ARGUMENTS = [
  '-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/',
];

function untrackedFiles(repoRoot: string): string[] {
  const output = git(repoRoot, ['ls-files', '--others', '--exclude-standard']) ?? '';

  return output.split('\n');
}

function addHunkLines(line: string, lines: Set<number>): void {
  const [hunk, firstLine, lineCount = 1] = HUNK_HEADER.exec(line) ?? [];

  if (!hunk) {
    return;
  }

  for (let offset = 0; offset < Number(lineCount); offset++) {
    lines.add(Number(firstLine) + offset);
  }
}

function parseAddedLines(diff: string): Map<string, Set<number>> {
  const linesByFile = new Map<string, Set<number>>();
  let currentLines = new Set<number>();

  for (const line of diff.split('\n')) {
    if (line.startsWith(NEW_FILE_PREFIX)) {
      currentLines = new Set();
      linesByFile.set(line.slice(NEW_FILE_PREFIX.length).trimEnd(), currentLines);
    }

    addHunkLines(line, currentLines);
  }

  return linesByFile;
}

function addedLines(repoRoot: string, base = defaultBase(repoRoot)): AddedLines {
  const diff = git(repoRoot, [...DIFF_ARGUMENTS, base]);

  if (diff === null) {
    throw new Error(`git diff against ${base} failed`);
  }

  const linesByFile = parseAddedLines(diff);
  const untracked = new Set(untrackedFiles(repoRoot));

  function has(file: string, line: number): boolean {
    return untracked.has(file) || linesByFile.get(file)?.has(line) === true;
  }

  return {
    has,
  };
}

function changedFiles(repoRoot: string, base = defaultBase(repoRoot)): string[] {
  const edited = (git(repoRoot, ['diff', '--name-only', base]) ?? '').split('\n');
  const allFiles = [...edited, ...untrackedFiles(repoRoot)];
  const namedFiles = allFiles.map((file) => file.trim()).filter(Boolean);
  const uniqueFiles = [...new Set(namedFiles)];

  return uniqueFiles.filter((file) => existsSync(resolve(repoRoot, file)));
}

/** The files under a folder of the repository, relative to that folder. */
function filterToCwd(files: string[], cwd: string): string[] {
  const folder = cwd.replace(CURRENT_FOLDER_PREFIX, '').replace(TRAILING_SLASHES, '');

  if (!folder) {
    return files;
  }

  const prefix = `${folder}/`;
  const filesInFolder = files.filter((file) => file.startsWith(prefix));

  return filesInFolder.map((file) => file.slice(prefix.length));
}

export {
  addedLines, changedFiles, filterToCwd, type AddedLines,
};
