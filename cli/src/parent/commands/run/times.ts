import type { CommandInput, CommandOutcome } from '../../core/command.js';
import { EXIT, UsageError } from '../../core/errors.js';
import { runDir } from '../../core/project/paths.js';
import { stageReport, sum, type StageTime } from '../../core/run/stage_report.js';

const EXISTING_TICKET_KEY = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

function describeTimes(ticket: string, stages: StageTime[]): string {
  if (stages.length === 0) {
    return `No times recorded for ${ticket}.`;
  }

  const total = Math.round(sum(stages.map(({ minutes }) => minutes)));

  return `${ticket} took ${total} minutes over ${stages.length} stages, waiting included.`;
}

function times({ project: { config }, run, args }: CommandInput): CommandOutcome {
  const ticket = args[0] ?? run?.ticket ?? '';

  if (!EXISTING_TICKET_KEY.test(ticket)) {
    throw new UsageError('Usage: nune times [KEY], or start a run first.');
  }

  const stages = stageReport(config.name, runDir(config.name, ticket));

  return {
    exitCode: EXIT.ok,
    summary: describeTimes(ticket, stages),
    results: stages,
    next: 'gate-1 and gate-2 are time spent waiting for you.',
  };
}

export {
  times,
};
