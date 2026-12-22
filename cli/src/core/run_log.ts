import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { headCommit, isAncestor } from './git.js';
import { readJsonFile } from './json_file.js';
import { runsDir } from './paths.js';

export type Stamp = { stage: string; at: string };
export type StageTime = { stage: string; minutes: number; averageMinutes: number; runs: number };
type RunLog = { ticket: string; base?: string; stamps: Stamp[] };

export const STOPPED = 'stopped';

const MS_PER_MINUTE = 60_000;

const logFile = (runDir: string) => join(runDir, 'run.json');

const stampNow = (stage: string): Stamp => ({ stage, at: new Date().toISOString() });

const roundToTenth = (value: number) => Math.round(value * 10) / 10;

const readLog = (runDir: string) => readJsonFile<RunLog>(logFile(runDir));

const saveLog = (runDir: string, log: RunLog) => writeFileSync(logFile(runDir), JSON.stringify(log, null, 2));

/** Opens or continues the log of a ticket, and returns the commit its changes are compared with. */
export function startLog(runDir: string, ticket: string, repoRoot: string): string | undefined {
  const previous = readLog(runDir);
  const canKeepBase = previous?.base !== undefined && isAncestor(repoRoot, previous.base);
  const base = canKeepBase ? previous.base : headCommit(repoRoot) ?? undefined;
  saveLog(runDir, { ticket, base, stamps: [...(previous?.stamps ?? []), stampNow('start')] });
  return base;
}

export function addStamp(runDir: string, stage: string): void {
  const log = readLog(runDir);
  if (log) saveLog(runDir, { ...log, stamps: [...log.stamps, stampNow(stage)] });
}

export function unmarkedStages(runDir: string, stages: string[]): string[] {
  const marked = new Set(readLog(runDir)?.stamps.map((stamp) => stamp.stage));
  return stages.filter((stage) => !marked.has(stage));
}

export function stageMinutes(stamps: Stamp[], now = new Date().toISOString()): Map<string, number> {
  const totals = new Map<string, number>();
  for (const [index, { stage, at }] of stamps.entries()) {
    if (stage === STOPPED) continue;
    const endedAt = stamps[index + 1]?.at ?? now;
    const minutes = (Date.parse(endedAt) - Date.parse(at)) / MS_PER_MINUTE;
    totals.set(stage, (totals.get(stage) ?? 0) + minutes);
  }
  return totals;
}

/** Minutes per stage of one run, beside the average over it and every finished run of the project. */
export function stageReport(project: string, runDir: string): StageTime[] {
  const current = readLog(runDir);
  if (!current) return [];
  const isCounted = (log: RunLog) => log.ticket === current.ticket || log.stamps.at(-1)?.stage === STOPPED;
  const runs = readdirSync(runsDir(project))
    .map((ticket) => readLog(join(runsDir(project), ticket)))
    .filter((log): log is RunLog => log !== null && isCounted(log))
    .map((log) => stageMinutes(log.stamps));
  return [...stageMinutes(current.stamps)].map(([stage, minutes]) => {
    const allMinutes = runs.flatMap((run) => run.get(stage) ?? []);
    const total = allMinutes.reduce((sum, runMinutes) => sum + runMinutes, 0);
    return {
      stage,
      minutes: roundToTenth(minutes),
      averageMinutes: roundToTenth(total / allMinutes.length),
      runs: allMinutes.length,
    };
  });
}
