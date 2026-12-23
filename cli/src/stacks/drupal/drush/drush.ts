import { spawnSync } from 'node:child_process';
import { ConfigError, GuardrailError } from '../../../canon/core/errors.js';
import { COMMAND_NOT_RUN_EXIT_CODE, MAX_OUTPUT_BYTES } from '../../../canon/core/limits.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { lastLineOf } from '../../../canon/core/text/text.js';
import { drupalConfig } from '../config_types.js';

type CommandResult = {
  exitCode: number;
  stdout: Buffer;
  stderr: string;
};
type DrushAnswer = {
  data: Record<string, unknown> | null;
  error: string;
};

const TIMEOUT_MS = 600_000;
const SHORTEST_ABBREVIATION = 2;
const DRUSH_PATH = 'vendor/bin/drush';
const WHITESPACE = /\s+/;
const SITE_ALIAS = /^@[\w.-]+$/;
const OPTION_PREFIX = '-';
const OPTIONS_WITH_VALUE = new Set(['--root', '-r', '--uri', '-l', '--define', '-D']);
const AFTER_REFUSAL = 'Ask the user if the database really has to change. To read data, use `nune drush php:eval` with an entity or database query.';

const REFUSED_COMMANDS = new Set([
  'sql:cli',
  'sql-cli',
  'sqlc',
  'sql:query',
  'sql-query',
  'sqlq',
  'sql:create',
  'sql-create',
  'sql:drop',
  'sql-drop',
  'sql:sync',
  'sql-sync',
  'sql:dump',
  'sql-dump',
  'config:pull',
  'cpull',
  'core:rsync',
  'core-rsync',
  'rsync',
  'site:install',
  'site-install',
  'si',
  'sin',
]);

/** Whether drush would expand the argument to the command, as in `sql:q` for `sql:query`. */
function abbreviates(argument: string, command: string): boolean {
  const typedParts = argument.toLowerCase().split(':');
  const commandParts = command.split(':');
  const isTooShort = argument.length < SHORTEST_ABBREVIATION;

  if (isTooShort || typedParts.length !== commandParts.length) {
    return false;
  }

  return commandParts.every((part, index) => part.startsWith(typedParts[index] ?? ''));
}

/** The command drush would run, or the site alias in front of it. */
function commandIn(args: string[]): string | undefined {
  return args.find((argument, index) => {
    const isOptionValue = OPTIONS_WITH_VALUE.has(args[index - 1] ?? '');

    return !argument.startsWith(OPTION_PREFIX) && !isOptionValue;
  });
}

function isRefused(command: string): boolean {
  const isRefusedCommand = [...REFUSED_COMMANDS].some((refused) => abbreviates(command, refused));

  return isRefusedCommand || SITE_ALIAS.test(command);
}

function assertSafeDrush(args: string[]): void {
  const command = commandIn(args);

  if (command === undefined || !isRefused(command)) {
    return;
  }

  throw new GuardrailError(
    `Refused: drush ${command}. nune does not run raw SQL, drop, dump, sync or reinstall databases, and never targets site aliases.`,
    AFTER_REFUSAL,
  );
}

function containerCommand(project: Project): string[] {
  const { container } = drupalConfig(project);

  if (container === undefined) {
    throw new ConfigError('No container in the project config. Set container, e.g. "docker compose exec -T web", or "" to run on this machine.');
  }

  return container.split(WHITESPACE).filter(Boolean);
}

function runInContainer(project: Project, args: string[], input = ''): CommandResult {
  const fullCommand = [...containerCommand(project), ...args];
  const [command = '', ...commandArgs] = fullCommand;

  const options = {
    cwd: project.repoRoot,
    input,
    timeout: TIMEOUT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
  };

  const result = spawnSync(command, commandArgs, options);

  if (result.error) {
    const stdout = result.stdout ?? Buffer.alloc(0);

    return {
      exitCode: COMMAND_NOT_RUN_EXIT_CODE,
      stdout,
      stderr: result.error.message,
    };
  }

  return {
    exitCode: result.status ?? 1,
    stdout: result.stdout,
    stderr: result.stderr.toString(),
  };
}

function runDrush(project: Project, args: string[], input?: string): CommandResult {
  return runInContainer(project, [DRUSH_PATH, ...args], input);
}

/** Runs drush and reads its answer as JSON. No output counts as an empty answer. */
function askDrush(project: Project, args: string[]): DrushAnswer {
  const { exitCode, stdout, stderr } = runDrush(project, [...args, '--format=json']);

  if (exitCode !== 0) {
    return {
      data: null,
      error: lastLineOf(stderr) || `exit ${exitCode}`,
    };
  }

  const text = stdout.toString().trim();

  if (!text) {
    return {
      data: {},
      error: '',
    };
  }

  try {
    return {
      data: JSON.parse(text),
      error: '',
    };
  } catch {
    return {
      data: null,
      error: 'drush did not return JSON',
    };
  }
}

export {
  askDrush,
  assertSafeDrush,
  runDrush,
  runInContainer,
};
