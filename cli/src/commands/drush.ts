import { assertSafeDrush, drush as runDrush } from '../backends/drupal/drush.js';
import { lastLines } from '../checks/terminal_text.js';
import { EXIT, UsageError } from '../core/errors.js';
import type { Command } from './command.js';

const STDOUT_LINES = 40;
const STDERR_LINES = 10;

export const drush: Command = ({ project, args }) => {
  if (args.length === 0) throw new UsageError('Usage: nune drush <command> [args]');
  assertSafeDrush(args);
  const { exitCode, stdout, stderr } = runDrush(project, args);
  const hasFailed = exitCode !== 0;
  return {
    exitCode: hasFailed ? EXIT.failed : EXIT.ok,
    summary: `drush ${args[0]} ${hasFailed ? `failed (exit ${exitCode})` : 'finished'}.`,
    results: {
      exitCode,
      stdout: lastLines(stdout.toString(), STDOUT_LINES),
      stderr: lastLines(stderr, STDERR_LINES),
    },
    next: hasFailed ? 'Read stderr, then rerun.' : 'Carry on.',
  };
};
