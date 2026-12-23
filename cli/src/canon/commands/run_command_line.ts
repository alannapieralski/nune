import type { Stack } from '../core/stack.js';
import { FLAG_PREFIX, parseArgs, PRETTY_FLAG, type Flags } from '../core/args.js';
import type { CommandInput, CommandOutcome, ReportOwner } from '../core/command.js';
import { ConfigError, EXIT, ExpectedError, messageOf, suggestFix } from '../core/errors.js';
import { ERROR_TEXT_LENGTH } from '../core/limits.js';
import { resolveProject } from '../core/project/config.js';
import { runsDir } from '../core/project/paths.js';
import type { Report } from '../core/report/report.js';
import { readRun, runDirFor } from '../core/run/run.js';
import { logUse } from '../core/run/use_log.js';
import { findCommand } from './registry.js';
import { NOT_SET_UP } from './run/active.js';
import { init } from './setup/init.js';

type CommandLine = {
  name: string;
  args: string[];
  flags: Flags;
};
type Attempt = Omit<Report, 'command'>;

const NO_OWNER: ReportOwner = {
  project: null,
  ticket: null,
  reportDir: runsDir('_unknown'),
};

function isPretty(commandLineArguments: string[], { passthroughCommands }: Stack): boolean {
  const [first = ''] = commandLineArguments;

  return !passthroughCommands.includes(first) && commandLineArguments.includes(PRETTY_FLAG);
}

function readCommandLine(commandLineArguments: string[], { passthroughCommands, flagsWithValue }: Stack): CommandLine {
  const [first = '', ...rest] = commandLineArguments;

  if (passthroughCommands.includes(first)) {
    return {
      name: first,
      args: rest,
      flags: {},
    };
  }

  const nuneArguments = commandLineArguments.filter((argument) => argument !== PRETTY_FLAG);
  const { positional, flags } = parseArgs(nuneArguments, flagsWithValue);
  const [name = '', ...args] = positional;

  return {
    name,
    args,
    flags,
  };
}

function describeFailure(error: unknown): CommandOutcome {
  const message = messageOf(error);

  if (error instanceof ExpectedError) {
    return {
      exitCode: error.exitCode,
      summary: message,
      results: null,
      next: error.next,
    };
  }

  const summary = `Unexpected error: ${message}`.slice(0, ERROR_TEXT_LENGTH);

  return {
    exitCode: EXIT.failed,
    summary,
    results: null,
    next: suggestFix(message),
  };
}

function readInput({ args, flags }: CommandLine, stack: Stack): CommandInput {
  const project = resolveProject(process.cwd());
  const run = readRun(project.config.name);
  const reportDir = runDirFor(project.config.name, run);

  return {
    stack,
    project,
    run,
    reportDir,
    args,
    flags,
  };
}

function ownerOf({ project, run, reportDir }: CommandInput): ReportOwner {
  return {
    project: project.config.name,
    ticket: run?.ticket ?? null,
    reportDir,
  };
}

function failedOutcome(error: unknown, commandName: string, owner: ReportOwner): CommandOutcome {
  const isOutsideProject = owner.project === null && error instanceof ConfigError;

  if (commandName === 'active' && isOutsideProject) {
    return NOT_SET_UP;
  }

  return describeFailure(error);
}

async function runCommand(commandLine: CommandLine, stack: Stack): Promise<Attempt> {
  let owner = NO_OWNER;

  try {
    if (commandLine.name === 'init' && !commandLine.flags.help) {
      const created = init(commandLine.flags, stack);

      return {
        owner: {
          ...owner,
          ...created.owner,
        },
        outcome: created,
      };
    }

    const command = findCommand(commandLine.name, commandLine.flags, stack);
    const input = readInput(commandLine, stack);

    owner = ownerOf(input);

    const outcome = await command(input);

    return {
      owner: {
        ...owner,
        ...outcome.owner,
      },
      outcome,
    };
  } catch (error) {
    return {
      owner,
      outcome: failedOutcome(error, commandLine.name, owner),
    };
  }
}

function logTicketUse({ name, flags }: CommandLine, { owner, outcome }: Attempt): void {
  if (owner.ticket === null) {
    return;
  }

  logUse(owner.reportDir, name, flags, outcome.exitCode);
}

async function runCommandLine(commandLineArguments: string[], stack: Stack): Promise<Report> {
  try {
    const commandLine = readCommandLine(commandLineArguments, stack);
    const attempt = await runCommand(commandLine, stack);

    logTicketUse(commandLine, attempt);

    return {
      command: commandLine.name,
      ...attempt,
    };
  } catch (error) {
    const command = commandLineArguments.find((argument) => !argument.startsWith(FLAG_PREFIX)) ?? '';

    return {
      command,
      owner: NO_OWNER,
      outcome: describeFailure(error),
    };
  }
}

export {
  isPretty,
  runCommandLine,
};
