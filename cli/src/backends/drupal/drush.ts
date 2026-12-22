import { spawnSync } from 'node:child_process';
import type { Project } from '../../core/config.js';
import { ConfigError, GuardrailError } from '../../core/errors.js';

export type CommandResult = { exitCode: number; stdout: Buffer; stderr: string };
export type DrushAnswer = { data: Record<string, unknown> | null; error: string };

const TIMEOUT_MS = 600_000;
const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
const COMMAND_NOT_RUN = 127;
const LINE_LENGTH = 300;
const SITE_ALIAS = /^@[\w.-]+$/;
const REFUSED_COMMANDS = new Set([
  'sql:drop', 'sql-drop', 'sql:sync', 'sql-sync', 'sql:dump', 'sql-dump',
  'core:rsync', 'core-rsync', 'rsync', 'site:install', 'site-install', 'si',
]);

export function assertSafeDrush(args: string[]): void {
  const refused = args.find((argument) => REFUSED_COMMANDS.has(argument) || SITE_ALIAS.test(argument));
  if (!refused) return;
  throw new GuardrailError(
    `Refused: drush ${refused}. nune does not drop, dump, sync or reinstall databases, and never targets site aliases.`,
  );
}

export const lastLineOf = (text: string) => text.trim().split('\n').pop()?.trim().slice(0, LINE_LENGTH) ?? '';

export function runInContainer({ config, repoRoot }: Project, args: string[], input = ''): CommandResult {
  if (config.container === undefined) {
    throw new ConfigError('No container in the project config. Set container, e.g. "docker compose exec -T web", or "" to run on this machine.');
  }
  const [command = '', ...commandArgs] = [...config.container.split(/\s+/).filter(Boolean), ...args];
  const result = spawnSync(command, commandArgs, {
    cwd: repoRoot,
    input,
    timeout: TIMEOUT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
  });
  if (result.error) {
    return { exitCode: COMMAND_NOT_RUN, stdout: result.stdout ?? Buffer.alloc(0), stderr: result.error.message };
  }
  return { exitCode: result.status ?? 1, stdout: result.stdout, stderr: result.stderr.toString() };
}

export const drush = (project: Project, args: string[], input?: string) =>
  runInContainer(project, ['vendor/bin/drush', ...args], input);

/** Runs drush and reads its answer as JSON. No output counts as an empty answer. */
export function askDrush(project: Project, args: string[]): DrushAnswer {
  const { exitCode, stdout, stderr } = drush(project, [...args, '--format=json']);
  if (exitCode !== 0) return { data: null, error: lastLineOf(stderr) || `exit ${exitCode}` };
  const text = stdout.toString().trim();
  if (!text) return { data: {}, error: '' };
  try {
    return { data: JSON.parse(text), error: '' };
  } catch {
    return { data: null, error: 'drush did not return JSON' };
  }
}
