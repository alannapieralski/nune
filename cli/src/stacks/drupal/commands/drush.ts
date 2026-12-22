import type { CommandInput, CommandOutcome } from '../../../parent/core/command.js';
import { EXIT, UsageError } from '../../../parent/core/errors.js';
import { lastLines } from '../../../parent/core/text/text.js';
import { assertSafeDrush, runDrush } from '../drush/drush.js';

const STDOUT_LINES = 40;
const STDERR_LINES = 10;

function drush({ project, args }: CommandInput): CommandOutcome {
  if (args.length === 0) {
    throw new UsageError('Usage: nune drush <command> [args]');
  }

  assertSafeDrush(args);
  const { exitCode, stdout, stderr } = runDrush(project, args);
  const results = {
    exitCode,
    stdout: lastLines(stdout.toString(), STDOUT_LINES),
    stderr: lastLines(stderr, STDERR_LINES),
  };

  if (exitCode !== 0) {
    const summary = `drush ${args[0]} failed (exit ${exitCode}).`;

    return {
      exitCode: EXIT.failed,
      summary,
      results,
      next: 'Read stderr, then rerun.',
    };
  }

  return {
    exitCode: EXIT.ok,
    summary: `drush ${args[0]} finished.`,
    results,
    next: 'Carry on.',
  };
}

export {
  drush,
};
