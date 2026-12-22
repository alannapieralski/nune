import type { CommandInput, CommandOutcome } from '../../../parent/core/command.js';
import { EXIT } from '../../../parent/core/errors.js';
import { removeFixtures } from '../fixtures/fixtures.js';

function unseed({ project, reportDir }: CommandInput): CommandOutcome {
  const { removed, left, error } = removeFixtures(project, reportDir);

  if (left.length > 0) {
    return {
      exitCode: EXIT.failed,
      summary: `Removed ${removed} fixtures, ${left.length} left: ${error}.`,
      results: left,
      next: 'Fix the error, then rerun.',
    };
  }

  return {
    exitCode: EXIT.ok,
    summary: `Removed ${removed} fixtures.`,
    results: left,
    next: 'Nothing left to clean up.',
  };
}

export {
  unseed,
};
