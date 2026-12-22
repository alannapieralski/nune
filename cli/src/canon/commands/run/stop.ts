import { NOTHING_REMOVED, type FixtureRemoval } from '../../core/stack.js';
import type { CommandInput, CommandOutcome } from '../../core/command.js';
import { EXIT } from '../../core/errors.js';
import { stopRun, type RunState } from '../../core/run/run.js';
import { stageReport } from '../../core/run/stage_report.js';

function removeRunFixtures({ stack, project, run, flags }: CommandInput): FixtureRemoval {
  if (!run || flags['keep-fixtures']) {
    return NOTHING_REMOVED;
  }

  return stack.removeFixtures(project, run.runDir);
}

function leftoversOutcome({ left, error }: FixtureRemoval, { ticket }: RunState): CommandOutcome {
  return {
    exitCode: EXIT.failed,
    summary: `Run stopped, but ${left.length} fixtures are still on the site: ${error}`,
    results: left,
    next: `Run \`nune start ${ticket}\`, then \`nune unseed\`.`,
  };
}

function stoppedOutcome(removed: number, run: RunState | null, project: string): CommandOutcome {
  let summary = 'No active run.';
  let times: unknown[] = [];

  if (run) {
    summary = 'Run stopped.';
    times = stageReport(project, run.runDir);
  }

  if (removed > 0) {
    summary = `${summary} ${removed} fixtures removed.`;
  }

  return {
    exitCode: EXIT.ok,
    summary,
    results: {
      active: false,
      times,
    },
    next: 'Run `nune start <KEY>` for the next ticket.',
  };
}

function stop(input: CommandInput): CommandOutcome {
  const { project, run } = input;
  const removal = removeRunFixtures(input);

  stopRun(project.config.name, run);

  if (run && removal.left.length > 0) {
    return leftoversOutcome(removal, run);
  }

  return stoppedOutcome(removal.removed, run, project.config.name);
}

export {
  stop,
};
