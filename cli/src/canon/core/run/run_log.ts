import { join } from 'node:path';
import { readJsonFile, writeJsonFile } from '../data/files.js';
import { headCommit, isAncestor } from '../git/git.js';

type Stamp = {
  stage: string;
  at: string;
};
type RunLog = {
  ticket: string;
  base?: string;
  stamps: Stamp[];
};

const STOPPED = 'stopped';
const LOG_FILE = 'run.json';

function readLog(runDir: string): RunLog | null {
  return readJsonFile<RunLog>(join(runDir, LOG_FILE));
}

function saveLog(runDir: string, log: RunLog): void {
  writeJsonFile(join(runDir, LOG_FILE), log);
}

function stampNow(stage: string): Stamp {
  return {
    stage,
    at: new Date().toISOString(),
  };
}

/** Opens or continues the log of a ticket, and returns the commit its changes are compared with. */
function startLog(runDir: string, ticket: string, repoRoot: string): string | undefined {
  const previous = readLog(runDir);
  const previousStamps = previous?.stamps ?? [];
  let base = previous?.base;

  if (base === undefined || !isAncestor(repoRoot, base)) {
    base = headCommit(repoRoot) ?? undefined;
  }

  saveLog(runDir, {
    ticket,
    base,
    stamps: [...previousStamps, stampNow('start')],
  });

  return base;
}

function addStamp(runDir: string, stage: string): void {
  const log = readLog(runDir);

  if (log) {
    saveLog(runDir, {
      ...log,
      stamps: [...log.stamps, stampNow(stage)],
    });
  }
}

function unmarkedStages(runDir: string, stages: string[]): string[] {
  const stamps = readLog(runDir)?.stamps ?? [];
  const marked = new Set(stamps.map((stamp) => stamp.stage));

  return stages.filter((stage) => !marked.has(stage));
}

export {
  addStamp,
  readLog,
  startLog,
  STOPPED,
  unmarkedStages,
  type RunLog,
  type Stamp,
};
