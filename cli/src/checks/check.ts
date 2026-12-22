import { extname, relative, resolve } from 'node:path';
import type { CheckDefinition, Project } from '../core/config.js';
import { addedLines, changedFiles, filterToCwd, type AddedLines } from '../core/git.js';
import { isSecretPath } from '../core/guard.js';
import { lintChanged, rulesFor } from './lint.js';
import { ERROR_LIMIT, parseErrors, type CheckError } from './parse_errors.js';
import { runShell, shellQuote } from './run_shell.js';
import { lastLines } from './terminal_text.js';

export type CheckResult = {
  name: string;
  ok: boolean;
  skipped?: boolean;
  durationMs: number;
  exitCode: number | null;
  output: string;
  errors: CheckError[];
};
export type CheckOptions = { isChangedOnly: boolean; only?: string[]; base?: string };

type Outcome = Omit<CheckResult, 'name' | 'durationMs'>;
type Changes = { files: string[]; added: AddedLines };

export const HOUSE_RULES = 'house-rules';

const FILES_PLACEHOLDER = '{files}';
const EVERYTHING = '.';
const DEFAULT_TIMEOUT_SECONDS = 300;
const SKIPPED: Outcome = {
  ok: true,
  skipped: true,
  exitCode: null,
  output: 'skipped: no relevant changed files',
  errors: [],
};

function findChanges({ config, repoRoot }: Project, base?: string): Changes {
  const isExcluded = (file: string) => (config.exclude ?? []).some((path) => file.startsWith(path));
  return {
    files: changedFiles(repoRoot, base).filter((file) => !isExcluded(file)),
    added: addedLines(repoRoot, base),
  };
}

/** The changed files a check should look at, relative to its folder. */
function relevantFiles({ cwd = '.', ext }: CheckDefinition, files: string[]): string[] {
  const hasExtension = (file: string) => !ext || ext.includes(extname(file).slice(1));
  return filterToCwd(files, cwd).filter((file) => !isSecretPath(file) && hasExtension(file));
}

/** The command with its files filled in, or null when no changed file is relevant. */
function commandFor(check: CheckDefinition, changes: Changes | null): string | null {
  if (!check.cmd.includes(FILES_PLACEHOLDER)) return check.cmd;
  const files = changes ? relevantFiles(check, changes.files).map(shellQuote) : [EVERYTHING];
  if (files.length === 0) return null;
  return check.cmd.split(FILES_PLACEHOLDER).join(files.join(' '));
}

/** Finds the changed file an error is about. A container may report it under another root. */
function changedFileOf(reportedFile: string, cwd: string, { repoRoot }: Project, changedPaths: string[]) {
  const localPath = relative(repoRoot, resolve(cwd, reportedFile));
  if (changedPaths.includes(localPath)) return localPath;
  const [longestMatch] = changedPaths
    .filter((path) => reportedFile.endsWith(`/${path}`))
    .sort((a, b) => b.length - a.length);
  return longestMatch;
}

function judgeNewLines(errors: CheckError[], cwd: string, project: Project, { files, added }: Changes) {
  const newErrors = errors
    .map((error) => ({ ...error, file: changedFileOf(error.file, cwd, project, files) ?? error.file }))
    .filter((error) => !files.includes(error.file) || added.has(error.file, error.line));
  return {
    ok: newErrors.length === 0,
    output: `${newErrors.length} on new lines, ${errors.length - newErrors.length} already there`,
    errors: newErrors.slice(0, ERROR_LIMIT),
  };
}

async function runCheck(check: CheckDefinition, project: Project, changes: Changes | null): Promise<Outcome> {
  const command = commandFor(check, changes);
  if (command === null) return SKIPPED;
  const cwd = resolve(project.repoRoot, check.cwd ?? '.');
  const timeoutSeconds = check.timeout ?? DEFAULT_TIMEOUT_SECONDS;
  const { exitCode, output, hasTimedOut } = await runShell(command, cwd, timeoutSeconds);
  if (hasTimedOut) {
    const timedOutOutput = `${lastLines(output)}\n[timed out after ${timeoutSeconds}s]`;
    return { ok: false, exitCode, output: timedOutOutput, errors: exitCode === 0 ? [] : parseErrors(output) };
  }
  if (exitCode === 0) return { ok: true, exitCode, output: lastLines(output), errors: [] };
  const errors = changes && check.newLinesOnly ? parseErrors(output, Infinity) : [];
  if (changes && errors.length > 0) return { exitCode, ...judgeNewLines(errors, cwd, project, changes) };
  return { ok: false, exitCode, output: lastLines(output), errors: parseErrors(output) };
}

function checkHouseRules({ config, repoRoot }: Project, { files, added }: Changes): Outcome {
  const errors = lintChanged(repoRoot, files, added, rulesFor(config));
  const output = errors.length > 0 ? `${errors.length} new lines break house rules` : 'new lines are clean';
  return { ok: errors.length === 0, exitCode: null, output, errors: errors.slice(0, ERROR_LIMIT) };
}

async function timed(name: string, run: () => Outcome | Promise<Outcome>): Promise<CheckResult> {
  const startedAt = Date.now();
  const { ok, skipped, ...details } = await run();
  if (skipped) return { name, ok, skipped, durationMs: 0, ...details };
  return { name, ok, durationMs: Date.now() - startedAt, ...details };
}

export async function runChecks(project: Project, { isChangedOnly, only, base }: CheckOptions): Promise<CheckResult[]> {
  const isWanted = (name: string) => !only || only.includes(name);
  const changes = isChangedOnly ? findChanges(project, base) : null;
  const hasHouseRules = rulesFor(project.config).length > 0;
  const results: CheckResult[] = [];
  if (changes && hasHouseRules && isWanted(HOUSE_RULES)) {
    results.push(await timed(HOUSE_RULES, () => checkHouseRules(project, changes)));
  }
  for (const [name, check] of Object.entries(project.config.checks ?? {})) {
    if (isWanted(name)) results.push(await timed(name, () => runCheck(check, project, changes)));
  }
  return results;
}
