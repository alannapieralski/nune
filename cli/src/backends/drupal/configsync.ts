import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { UsageError } from '../../core/args.js';
import { ConfigError, type ProjectConfig } from '../../core/config.js';
import { drush, runInContainer } from './drupal.js';

export type ConfigChange = 'added' | 'changed' | 'deleted';
export interface ConfigResult { name: string; ok: boolean; change: ConfigChange; state: 'in sync folder' | 'not exported' | 'written' | 'conflict' }

const EXPORT_DIR = '/tmp/nune-config-export';

export function exportConfig(config: ProjectConfig, repoRoot: string, dest: string): number {
  runInContainer(config, repoRoot, ['rm', '-rf', EXPORT_DIR]);
  const exported = drush(config, repoRoot, ['config:export', '-y', `--destination=${EXPORT_DIR}`]);
  if (exported.code !== 0) throw new ConfigError(`drush config:export failed: ${exported.stderr.trim().slice(-300)}`);
  const archive = runInContainer(config, repoRoot, ['tar', '-C', EXPORT_DIR, '-cf', '-', '.']);
  runInContainer(config, repoRoot, ['rm', '-rf', EXPORT_DIR]);
  if (archive.code !== 0) throw new ConfigError(`Could not copy the config export: ${archive.stderr.slice(-300)}`);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const unpacked = spawnSync('tar', ['-xf', '-', '-C', dest], { input: archive.stdout });
  if (unpacked.status !== 0) throw new ConfigError(`Could not unpack the config export: ${unpacked.stderr}`);
  return listYaml(dest).length;
}

const listYaml = (dir: string) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.yml')).sort();

const readOrNull = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);

function mergeInto(sync: string, before: string, after: string, scratch: string): string | null {
  const paths = [sync, before, after].map((text, i) => {
    const path = join(scratch, `merge-${i}`);
    writeFileSync(path, text);
    return path;
  });
  const r = spawnSync('git', ['merge-file', '-p', ...paths], { encoding: 'utf8' });
  paths.forEach((p) => rmSync(p, { force: true }));
  if (r.status === null || r.status > 127) throw new ConfigError(`git merge-file failed: ${r.stderr}`);
  return r.status === 0 ? r.stdout : null;
}

export function compareConfig(before: string, after: string, syncDir: string, write: boolean): ConfigResult[] {
  const results: ConfigResult[] = [];
  for (const file of [...new Set([...listYaml(before), ...listYaml(after)])].sort()) {
    const old = readOrNull(join(before, file));
    const now = readOrNull(join(after, file));
    if (old === now) continue;
    const syncPath = join(syncDir, file);
    const sync = readOrNull(syncPath);
    const change: ConfigChange = old === null ? 'added' : now === null ? 'deleted' : 'changed';
    const target = now === null ? null : sync === now ? now : sync === null ? (old === null ? now : undefined) : mergeInto(sync, old ?? '', now, dirname(before)) ?? undefined;
    const name = file.replace(/\.yml$/, '');
    if (target === undefined) { results.push({ name, ok: false, change, state: 'conflict' }); continue; }
    if (target === sync) { results.push({ name, ok: true, change, state: 'in sync folder' }); continue; }
    if (!write) { results.push({ name, ok: false, change, state: 'not exported' }); continue; }
    if (target === null) rmSync(syncPath);
    else { mkdirSync(dirname(syncPath), { recursive: true }); writeFileSync(syncPath, target); }
    results.push({ name, ok: true, change, state: 'written' });
  }
  return results;
}

export function runConfigCompare(config: ProjectConfig, repoRoot: string, runDir: string, write: boolean): ConfigResult[] {
  const before = join(runDir, 'config-before');
  if (!existsSync(before)) throw new UsageError('No config baseline for this run. Run `nune config --baseline` before you change any config.');
  const syncDir = join(repoRoot, config.configSync ?? 'config/sync');
  if (!existsSync(syncDir)) throw new ConfigError(`${syncDir} does not exist. Set configSync in the project config.`);
  const after = join(runDir, 'config-after');
  exportConfig(config, repoRoot, after);
  return compareConfig(before, after, syncDir, write);
}
