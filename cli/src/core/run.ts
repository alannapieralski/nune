import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Project } from './config.js';
import { readJsonFile } from './json_file.js';
import { runDir, stateFile } from './paths.js';
import { addStamp, startLog, STOPPED } from './run_log.js';

export type RunState = { ticket: string; startedAt: string; root: string; runDir: string; base?: string };

const NO_TICKET = '_adhoc';

export const readRun = (project: string) => readJsonFile<RunState>(stateFile(project));

export const runDirFor = (project: string, run: RunState | null) => run?.runDir ?? runDir(project, NO_TICKET);

export function startRun({ config, repoRoot }: Project, ticket: string): RunState {
  const directory = runDir(config.name, ticket);
  mkdirSync(directory, { recursive: true });
  mkdirSync(dirname(stateFile(config.name)), { recursive: true });
  const base = startLog(directory, ticket, repoRoot);
  const run: RunState = { ticket, startedAt: new Date().toISOString(), root: repoRoot, runDir: directory, base };
  writeFileSync(stateFile(config.name), JSON.stringify(run, null, 2));
  return run;
}

export function stopRun(project: string, run: RunState | null): void {
  if (run) addStamp(run.runDir, STOPPED);
  rmSync(stateFile(project), { force: true });
}
