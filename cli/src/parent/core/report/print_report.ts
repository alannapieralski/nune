import { EXIT } from '../errors.js';
import { capEnvelope } from './cap.js';
import { pretty } from './pretty.js';
import type { Envelope, Report } from './report.js';

function toEnvelope({ command, owner, outcome }: Report): Envelope {
  const { exitCode, summary, results, next } = outcome;

  return {
    ok: exitCode === EXIT.ok,
    command: command || 'nune',
    project: owner.project,
    ticket: owner.ticket,
    summary,
    results,
    next,
  };
}

function printReport(report: Report, isPretty: boolean): void {
  const envelope = toEnvelope(report);
  let text: string;

  if (isPretty) {
    text = pretty(envelope);
  } else {
    text = capEnvelope(envelope, report.owner.reportDir);
  }

  process.stdout.write(`${text}\n`);
}

export {
  printReport,
};
