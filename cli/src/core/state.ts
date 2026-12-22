import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { nuneHome } from './config.js';
import { headCommit, isAncestor } from './git.js';

export interface RunState { ticket: string; startedAt: string; root: string; runDir: string; base?: string }
export interface Stamp { stage: string; at: string }
export interface StageTime { stage: string; minutes: number; averageMinutes: number; runs: number }
interface RunLog { ticket: string; base?: string; stamps: Stamp[] }

const STOPPED = 'stopped';
const statePath = (name: string) => join(nuneHome(), 'state', `${name}.json`);
const logPath = (runDir: string) => join(runDir, 'run.json');

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, 'utf8')) as T; } catch { return null; }
}

export const readState = (name: string) => readJson<RunState>(statePath(name));

export function addStamp(runDir: string, stage: string): void {
  const log = readJson<RunLog>(logPath(runDir));
  if (!log) return;
  writeFileSync(logPath(runDir), JSON.stringify({ ...log, stamps: [...log.stamps, { stage, at: new Date().toISOString() }] }, null, 2));
}

export function unmarkedStages(runDir: string, stages: string[]): string[] {
  const marked = new Set(readJson<RunLog>(logPath(runDir))?.stamps.map((s) => s.stage));
  return stages.filter((stage) => !marked.has(stage));
}

export function startRun(name: string, ticket: string, root: string): RunState {
  const runDir = join(nuneHome(), 'runs', name, ticket) + '/';
  mkdirSync(runDir, { recursive: true });
  mkdirSync(join(nuneHome(), 'state'), { recursive: true });
  const previous = readJson<RunLog>(logPath(runDir));
  const base = previous?.base && isAncestor(root, previous.base) ? previous.base : headCommit(root) ?? undefined;
  writeFileSync(logPath(runDir), JSON.stringify({ ticket, base, stamps: previous?.stamps ?? [] }));
  addStamp(runDir, 'start');
  const st: RunState = { ticket, startedAt: new Date().toISOString(), root, runDir, base };
  writeFileSync(statePath(name), JSON.stringify(st, null, 2));
  return st;
}

export function stopRun(name: string): boolean {
  const st = readState(name);
  if (st) addStamp(st.runDir, STOPPED);
  rmSync(statePath(name), { force: true });
  return st !== null;
}

export function runDirFor(name: string): string {
  const st = readState(name);
  return st ? st.runDir : join(nuneHome(), 'runs', name, '_adhoc') + '/';
}

export function stageMinutes(stamps: Stamp[], now = new Date().toISOString()): Map<string, number> {
  const totals = new Map<string, number>();
  stamps.forEach(({ stage, at }, i) => {
    if (stage === STOPPED) return;
    const minutes = (Date.parse(stamps[i + 1]?.at ?? now) - Date.parse(at)) / 60_000;
    totals.set(stage, (totals.get(stage) ?? 0) + minutes);
  });
  return totals;
}

export function stageReport(name: string, runDir: string): StageTime[] {
  const runsDir = join(nuneHome(), 'runs', name);
  const current = readJson<RunLog>(logPath(runDir));
  if (!current) return [];
  const all = readdirSync(runsDir)
    .map((ticket) => readJson<RunLog>(logPath(join(runsDir, ticket))))
    .filter((log): log is RunLog => log !== null && (log.ticket === current.ticket || log.stamps.at(-1)?.stage === STOPPED))
    .map((log) => stageMinutes(log.stamps));
  const round = (n: number) => Math.round(n * 10) / 10;
  return [...stageMinutes(current.stamps)].map(([stage, minutes]) => {
    const seen = all.flatMap((run) => run.get(stage) ?? []);
    return { stage, minutes: round(minutes), averageMinutes: round(seen.reduce((a, b) => a + b, 0) / seen.length), runs: seen.length };
  });
}
