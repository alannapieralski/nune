import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { nuneHome } from './config.js';

export interface RunState { ticket: string; startedAt: string; root: string; runDir: string }

const statePath = (name: string) => join(nuneHome(), 'state', `${name}.json`);

export function readState(name: string): RunState | null {
  const p = statePath(name);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')) as RunState; } catch { return null; }
}

export function startRun(name: string, ticket: string, root: string): RunState {
  const runDir = join(nuneHome(), 'runs', name, ticket) + '/';
  mkdirSync(runDir, { recursive: true });
  mkdirSync(join(nuneHome(), 'state'), { recursive: true });
  const st: RunState = { ticket, startedAt: new Date().toISOString(), root, runDir };
  writeFileSync(statePath(name), JSON.stringify(st, null, 2));
  return st;
}

export function stopRun(name: string): boolean {
  const had = existsSync(statePath(name));
  rmSync(statePath(name), { force: true });
  return had;
}

export function runDirFor(name: string): string {
  const st = readState(name);
  return st ? st.runDir : join(nuneHome(), 'runs', name, '_adhoc') + '/';
}
