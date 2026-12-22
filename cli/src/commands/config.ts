import { baselineDir, compareWithBaseline, exportConfig, type ConfigResult } from '../backends/drupal/config_sync.js';
import { EXIT, UsageError } from '../core/errors.js';
import { requireRun, failuresIn, type Command } from './command.js';

function suggestNext(failed: ConfigResult[], runDir: string): string {
  if (failed.length === 0) return 'Review the sync folder with git diff.';
  const conflict = failed.find(({ state }) => state === 'conflict');
  if (conflict) return `Merge ${conflict.name} by hand: compare ${runDir}config-before and config-after.`;
  return 'Run `nune config --write` to add only these changes to the sync folder.';
}

export const config: Command = ({ project, run, flags }) => {
  const { runDir } = requireRun(run);
  if (flags.baseline && flags.write) throw new UsageError('Use either --baseline or --write, not both.');
  if (flags.baseline) {
    const total = exportConfig(project, baselineDir(runDir));
    return {
      exitCode: EXIT.ok,
      summary: `Config baseline saved (${total} items).`,
      results: null,
      next: 'Change config through Drupal, then run `nune config`.',
    };
  }
  const results = compareWithBaseline(project, runDir, flags.write === true);
  const failed = failuresIn(results);
  const missingNote = failed.length > 0 ? `, ${failed.length} not in the sync folder` : '';
  return {
    exitCode: failed.length > 0 ? EXIT.failed : EXIT.ok,
    summary: `This run changed ${results.length} config items${missingNote}.`,
    results,
    next: suggestNext(failed, runDir),
  };
};
