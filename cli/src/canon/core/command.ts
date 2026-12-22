import type { Stack } from './stack.js';
import type { Flags } from './args.js';
import type { ExitCode } from './errors.js';
import type { Project } from './project/config_types.js';
import type { RunState } from './run/run.js';

type ReportOwner = {
  project: string | null;
  ticket: string | null;
  reportDir: string;
};
type CommandInput = {
  stack: Stack;
  project: Project;
  run: RunState | null;
  reportDir: string;
  args: string[];
  flags: Flags;
};
type CommandOutcome = {
  exitCode: ExitCode;
  summary: string;
  results: unknown;
  next: string;
  owner?: Partial<ReportOwner>;
};
type Command = (input: CommandInput) => CommandOutcome | Promise<CommandOutcome>;

export {
  type Command,
  type CommandInput,
  type CommandOutcome,
  type ReportOwner,
};
