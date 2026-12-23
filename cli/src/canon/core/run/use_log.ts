import { appendFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readTextOrNull } from '../data/files.js';
import type { Flags } from '../args.js';
import { EXIT, type ExitCode } from '../errors.js';
import { runsDir } from '../project/paths.js';

type CommandUse = {
  command: string;
  flags: string[];
  exitCode: ExitCode;
  at: string;
};
type TicketUse = CommandUse & {
  ticket: string;
};
type CommandTotal = {
  name: string;
  tickets: number;
  calls: number;
  notOk: number;
  flags: Record<string, number>;
};

const USE_FILE = 'usage.jsonl';
const LOGGING_OFF = 'off';

/** Notes the command and its flag names, never their values. */
function logUse(runDir: string, command: string, flags: Flags, exitCode: ExitCode): void {
  if (process.env.NUNE_USAGE === LOGGING_OFF || !existsSync(runDir)) {
    return;
  }

  const use: CommandUse = {
    command,
    flags: Object.keys(flags),
    exitCode,
    at: new Date().toISOString(),
  };

  appendFileSync(join(runDir, USE_FILE), `${JSON.stringify(use)}\n`);
}

function readTicketUses(project: string, ticket: string): TicketUse[] {
  const text = readTextOrNull(join(runsDir(project), ticket, USE_FILE)) ?? '';
  const lines = text.split('\n').filter(Boolean);

  return lines.map((line) => ({
    ...JSON.parse(line) as CommandUse,
    ticket,
  }));
}

function readUses(project: string): TicketUse[] {
  if (!existsSync(runsDir(project))) {
    return [];
  }

  return readdirSync(runsDir(project)).flatMap((ticket) => readTicketUses(project, ticket));
}

function countFlags(uses: TicketUse[]): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const flag of uses.flatMap(({ flags }) => flags)) {
    counts[flag] = (counts[flag] ?? 0) + 1;
  }

  return counts;
}

function countTickets(uses: TicketUse[]): number {
  return new Set(uses.map(({ ticket }) => ticket)).size;
}

function totalFor(name: string, allUses: TicketUse[]): CommandTotal {
  const uses = allUses.filter(({ command }) => command === name);

  return {
    name,
    tickets: countTickets(uses),
    calls: uses.length,
    notOk: uses.filter(({ exitCode }) => exitCode !== EXIT.ok).length,
    flags: countFlags(uses),
  };
}

export {
  countTickets,
  logUse,
  readUses,
  totalFor,
  type CommandTotal,
};
