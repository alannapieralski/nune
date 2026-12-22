import { EXIT, UsageError } from '../core/errors.js';
import { startRun } from '../core/run.js';
import type { Command } from './command.js';

const isTicketKey = (key: string) => /^[A-Za-z0-9._-]+$/.test(key) && key !== '.' && key !== '..';

export const start: Command = ({ project, args: [key = ''] }) => {
  if (!isTicketKey(key)) throw new UsageError('Usage: nune start <KEY> (letters, digits, . _ -)');
  const { ticket, runDir } = startRun(project, key);
  return {
    exitCode: EXIT.ok,
    summary: `Run ${ticket} started for ${project.config.name}.`,
    results: { ticket, runDir },
    next: 'Run `nune check --changed` as you work.',
    owner: { ticket, reportDir: runDir },
  };
};
