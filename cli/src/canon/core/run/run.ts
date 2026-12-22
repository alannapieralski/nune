import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { readJsonFile, writeJsonFile } from '../data/files.js';
import type { Project } from '../project/config_types.js';
import { runDir, stateFile } from '../project/paths.js';
import { addStamp, startLog, STOPPED } from './run_log.js';

type RunState = {
  ticket: string;
  startedAt: string;
  root: string;
  runDir: string;
  base?: string;
};

const NO_TICKET = '_adhoc';

function readRun(project: string): RunState | null {
  return readJsonFile<RunState>(stateFile(project));
}

function runDirFor(project: string, run: RunState | null): string {
  return run?.runDir ?? runDir(project, NO_TICKET);
}

function startRun({ config, repoRoot }: Project, ticket: string): RunState {
  const directory = runDir(config.name, ticket);

  mkdirSync(directory, {
    recursive: true,
  });

  mkdirSync(dirname(stateFile(config.name)), {
    recursive: true,
  });

  const base = startLog(directory, ticket, repoRoot);
  const startedAt = new Date().toISOString();

  const run: RunState = {
    ticket,
    startedAt,
    root: repoRoot,
    runDir: directory,
    base,
  };

  writeJsonFile(stateFile(config.name), run);

  return run;
}

function stopRun(project: string, run: RunState | null): void {
  if (run) {
    addStamp(run.runDir, STOPPED);
  }

  rmSync(stateFile(project), {
    force: true,
  });
}

export {
  readRun,
  runDirFor,
  startRun,
  stopRun,
  type RunState,
};
