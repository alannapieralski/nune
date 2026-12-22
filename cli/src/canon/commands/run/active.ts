import type { CommandInput, CommandOutcome } from '../../core/command.js';
import { EXIT } from '../../core/errors.js';

const NO_ACTIVE_RUN = {
  active: false,
  ticket: null,
};

const NOT_SET_UP: CommandOutcome = {
  exitCode: EXIT.failed,
  summary: 'No project config matches this directory, so no run is active.',
  results: NO_ACTIVE_RUN,
  next: 'Run `nune init` to set up this repository.',
};

function active({ run }: CommandInput): CommandOutcome {
  if (!run) {
    return {
      exitCode: EXIT.failed,
      summary: 'No active run.',
      results: NO_ACTIVE_RUN,
      next: 'Run `nune start <KEY>`.',
    };
  }

  return {
    exitCode: EXIT.ok,
    summary: `Run ${run.ticket} is active.`,
    results: {
      active: true,
      ticket: run.ticket,
    },
    next: 'Continue the ticket.',
  };
}

;

export {
  active,
  NOT_SET_UP,
};
