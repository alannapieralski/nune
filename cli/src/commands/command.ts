import { existsSync, readFileSync } from 'node:fs';
import type { Flags } from '../core/args.js';
import type { Project } from '../core/config.js';
import { UsageError, type ExitCode } from '../core/errors.js';
import type { RunState } from '../core/run.js';

/** What a report belongs to, and the folder for its full version. */
export type ReportOwner = { project: string | null; ticket: string | null; reportDir: string };

export type CommandInput = {
  project: Project;
  run: RunState | null;
  reportDir: string;
  args: string[];
  flags: Flags;
};
export type CommandOutcome = {
  exitCode: ExitCode;
  summary: string;
  results: unknown;
  next: string;
  owner?: Partial<ReportOwner>;
};
export type Command = (input: CommandInput) => CommandOutcome | Promise<CommandOutcome>;

export function requireRun(run: RunState | null, reason = ''): RunState {
  if (!run) throw new UsageError(`No active run. Run \`nune start <KEY>\` first${reason}.`);
  return run;
}

export function readInputFile(path: string, kind: string): string {
  if (!existsSync(path)) throw new UsageError(`No ${kind} file at ${path}.`);
  return readFileSync(path, 'utf8');
}

export const failuresIn = <Result extends { ok: boolean }>(results: Result[]) => results.filter(({ ok }) => !ok);
