import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { readTextOrNull } from '../core/data/files.js';
import { UsageError } from '../core/errors.js';
import type { RunState } from '../core/run/run.js';

function requireRun(run: RunState | null, reason = ''): RunState {
  if (!run) {
    throw new UsageError(`No active run. Run \`nune start <KEY>\` first${reason}.`);
  }

  return run;
}

/** The file in the current folder, else in the run folder. */
function findInputFile(fileName: string, runDir: string): string {
  const path = resolve(process.cwd(), fileName);

  if (existsSync(path)) {
    return path;
  }

  return resolve(runDir, fileName);
}

function readInputFile(path: string, kind: string): string {
  const text = readTextOrNull(path);

  if (text === null) {
    throw new UsageError(`No ${kind} file at ${path}.`);
  }

  return text;
}

function failuresIn<Result extends {
  ok: boolean;
}>(results: Result[]): Result[] {
  return results.filter(({ ok }) => !ok);
}

export {
  failuresIn,
  findInputFile,
  readInputFile,
  requireRun,
};
