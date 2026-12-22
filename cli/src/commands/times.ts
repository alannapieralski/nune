import { EXIT, UsageError } from '../core/errors.js';
import { runDir } from '../core/paths.js';
import { stageReport } from '../core/run_log.js';
import type { Command } from './command.js';

const isTicketKey = (key: string) => /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(key);

export const times: Command = ({ project: { config }, run, args }) => {
  const ticket = args[0] ?? run?.ticket ?? '';
  if (!isTicketKey(ticket)) throw new UsageError('Usage: nune times [KEY], or start a run first.');
  const stages = stageReport(config.name, runDir(config.name, ticket));
  const total = Math.round(stages.reduce((sum, { minutes }) => sum + minutes, 0));
  return {
    exitCode: EXIT.ok,
    summary: stages.length > 0
      ? `${ticket} took ${total} minutes over ${stages.length} stages, waiting included.`
      : `No times recorded for ${ticket}.`,
    results: stages,
    next: 'gate-1 and gate-2 are time spent waiting for you.',
  };
};
