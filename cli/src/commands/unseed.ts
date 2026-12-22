import { removeFixtures } from '../backends/drupal/fixtures.js';
import { EXIT } from '../core/errors.js';
import type { Command } from './command.js';

export const unseed: Command = ({ project, reportDir }) => {
  const { removed, left, error } = removeFixtures(project, reportDir);
  if (left.length > 0) {
    return {
      exitCode: EXIT.failed,
      summary: `Removed ${removed} fixtures, ${left.length} left: ${error}.`,
      results: left,
      next: 'Fix the error, then rerun.',
    };
  }
  return { exitCode: EXIT.ok, summary: `Removed ${removed} fixtures.`, results: left, next: 'Nothing left to clean up.' };
};
