import { EXIT } from '../core/errors.js';
import type { Command, CommandOutcome } from './command.js';

export const NOT_SET_UP: CommandOutcome = {
  exitCode: EXIT.failed,
  summary: 'No project config matches this directory, so no run is active.',
  results: { active: false, ticket: null },
  next: 'Run `nune init` to set up this repository.',
};

export const active: Command = ({ run }) => {
  if (!run) {
    return {
      exitCode: EXIT.failed,
      summary: 'No active run.',
      results: { active: false, ticket: null },
      next: 'Run `nune start <KEY>`.',
    };
  }
  return {
    exitCode: EXIT.ok,
    summary: `Run ${run.ticket} is active.`,
    results: { active: true, ticket: run.ticket },
    next: 'Continue the ticket.',
  };
};
