import type { CommandInput, CommandOutcome } from '../../core/command.js';
import { EXIT, UsageError } from '../../core/errors.js';
import { startRun } from '../../core/run/run.js';

const TICKET_KEY_CHARACTERS = /^[A-Za-z0-9._-]+$/;

function isTicketKey(key: string): boolean {
  const isFolderShorthand = key === '.' || key === '..';

  return TICKET_KEY_CHARACTERS.test(key) && !isFolderShorthand;
}

function start({ project, args: [key = ''] }: CommandInput): CommandOutcome {
  if (!isTicketKey(key)) {
    throw new UsageError('Usage: nune start <KEY> (letters, digits, . _ -)');
  }

  const { ticket, runDir } = startRun(project, key);

  return {
    exitCode: EXIT.ok,
    summary: `Run ${ticket} started for ${project.config.name}.`,
    results: {
      ticket,
      runDir,
    },
    next: 'Run `nune check --changed` as you work.',
    owner: {
      ticket,
      reportDir: runDir,
    },
  };
}

export {
  start,
};
