import { NOTHING_REMOVED, removeFixtures } from '../backends/drupal/fixtures.js';
import { EXIT } from '../core/errors.js';
import { stopRun } from '../core/run.js';
import { stageReport } from '../core/run_log.js';
import type { Command } from './command.js';

export const stop: Command = ({ project, run, flags }) => {
  const shouldRemove = run && !flags['keep-fixtures'];
  const { removed, left, error } = shouldRemove ? removeFixtures(project, run.runDir) : NOTHING_REMOVED;
  stopRun(project.config.name, run);
  if (run && left.length > 0) {
    return {
      exitCode: EXIT.failed,
      summary: `Run stopped, but ${left.length} fixtures are still on the site: ${error}`,
      results: left,
      next: `Run \`nune start ${run.ticket}\`, then \`nune unseed\`.`,
    };
  }
  const removedNote = removed > 0 ? ` ${removed} fixtures removed.` : '';
  return {
    exitCode: EXIT.ok,
    summary: `${run ? 'Run stopped.' : 'No active run.'}${removedNote}`,
    results: { active: false, times: run ? stageReport(project.config.name, run.runDir) : [] },
    next: 'Run `nune start <KEY>` for the next ticket.',
  };
};
