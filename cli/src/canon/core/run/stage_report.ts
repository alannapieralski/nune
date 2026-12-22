import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MS_PER_MINUTE } from '../limits.js';
import { runsDir } from '../project/paths.js';
import { readLog, STOPPED, type RunLog, type Stamp } from './run_log.js';

type StageTime = {
  stage: string;
  minutes: number;
  averageMinutes: number;
  runs: number;
};

const TENTHS_PER_UNIT = 10;

function roundToTenth(value: number): number {
  return Math.round(value * TENTHS_PER_UNIT) / TENTHS_PER_UNIT;
}

function sum(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}

function stageMinutes(stamps: Stamp[], now = new Date().toISOString()): Map<string, number> {
  const totals = new Map<string, number>();

  for (const [index, { stage, at }] of stamps.entries()) {
    if (stage === STOPPED) {
      continue;
    }

    const endedAt = stamps[index + 1]?.at ?? now;
    const minutes = (Date.parse(endedAt) - Date.parse(at)) / MS_PER_MINUTE;
    const minutesSoFar = totals.get(stage) ?? 0;

    totals.set(stage, minutesSoFar + minutes);
  }

  return totals;
}

/** The stage times of the given run and of every finished run of the project. */
function readCountedRuns(project: string, currentTicket: string): Map<string, number>[] {
  function isCounted(log: RunLog | null): log is RunLog {
    if (!log) {
      return false;
    }

    return log.ticket === currentTicket || log.stamps.at(-1)?.stage === STOPPED;
  }

  const logs = readdirSync(runsDir(project)).map((ticket) => readLog(join(runsDir(project), ticket)));

  return logs.filter(isCounted).map((log) => stageMinutes(log.stamps));
}

function summariseStage(stage: string, minutes: number, runs: Map<string, number>[]): StageTime {
  const allMinutes = runs.flatMap((run) => run.get(stage) ?? []);
  const averageMinutes = sum(allMinutes) / allMinutes.length;

  return {
    stage,
    minutes: roundToTenth(minutes),
    averageMinutes: roundToTenth(averageMinutes),
    runs: allMinutes.length,
  };
}

/** Minutes per stage of one run, beside the average over it and every finished run of the project. */
function stageReport(project: string, runDir: string): StageTime[] {
  const current = readLog(runDir);

  if (!current) {
    return [];
  }

  const runs = readCountedRuns(project, current.ticket);
  const currentStages = [...stageMinutes(current.stamps)];

  return currentStages.map(([stage, minutes]) => summariseStage(stage, minutes, runs));
}

export {
  stageMinutes,
  stageReport,
  sum,
  type StageTime,
};
