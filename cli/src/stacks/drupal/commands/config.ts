import { failuresIn, requireRun } from '../../../parent/commands/command_input.js';
import type { CommandInput, CommandOutcome } from '../../../parent/core/command.js';
import { EXIT, UsageError } from '../../../parent/core/errors.js';
import type { Project } from '../../../parent/core/project/config_types.js';
import { compareWithBaseline, type ConfigResult } from '../config_sync/compare.js';
import { AFTER_FOLDER, baselineDir, BEFORE_FOLDER, exportConfig } from '../config_sync/export.js';

function suggestNext(failed: ConfigResult[], runDir: string): string {
  if (failed.length === 0) {
    return 'Review the sync folder with git diff.';
  }

  const conflict = failed.find(({ state }) => state === 'conflict');

  if (conflict) {
    return `Merge ${conflict.name} by hand: compare ${runDir}${BEFORE_FOLDER} and ${AFTER_FOLDER}.`;
  }

  return 'Run `nune config --write` to add only these changes to the sync folder.';
}

function saveBaseline(project: Project, runDir: string): CommandOutcome {
  const total = exportConfig(project, baselineDir(runDir));

  return {
    exitCode: EXIT.ok,
    summary: `Config baseline saved (${total} items).`,
    results: null,
    next: 'Change config through Drupal, then run `nune config`.',
  };
}

function reportChanges(results: ConfigResult[], runDir: string): CommandOutcome {
  const failed = failuresIn(results);
  let exitCode: CommandOutcome['exitCode'] = EXIT.ok;
  let missingNote = '';

  if (failed.length > 0) {
    exitCode = EXIT.failed;
    missingNote = `, ${failed.length} not in the sync folder`;
  }

  const summary = `This run changed ${results.length} config items${missingNote}.`;

  return {
    exitCode,
    summary,
    results,
    next: suggestNext(failed, runDir),
  };
}

function config({ project, run, flags }: CommandInput): CommandOutcome {
  const { runDir } = requireRun(run);

  if (flags.baseline && flags.write) {
    throw new UsageError('Use either --baseline or --write, not both.');
  }

  if (flags.baseline) {
    return saveBaseline(project, runDir);
  }

  const results = compareWithBaseline(project, runDir, flags.write === true);

  return reportChanges(results, runDir);
}

export {
  config,
};
