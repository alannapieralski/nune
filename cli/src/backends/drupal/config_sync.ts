import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Project } from '../../core/config.js';
import { ConfigError, UsageError } from '../../core/errors.js';
import { drush, runInContainer } from './drush.js';

type ConfigChange = 'added' | 'changed' | 'deleted';
type ConfigState = 'in sync folder' | 'not exported' | 'written' | 'conflict';
export type ConfigResult = { name: string; ok: boolean; change: ConfigChange; state: ConfigState };

/** The content of one config file in each place, or null where it does not exist. */
type ConfigVersions = { before: string | null; after: string | null; sync: string | null };

const CONTAINER_EXPORT_DIR = '/tmp/nune-config-export';
const DEFAULT_SYNC_DIR = 'config/sync';
const ERROR_LENGTH = 300;
const MAX_MERGE_CONFLICTS = 127;
const CONFLICT = Symbol('conflict');

export const baselineDir = (runDir: string) => join(runDir, 'config-before');

const listYamlFiles = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.yml')).sort();

const readOrNull = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);

function archiveActiveConfig(project: Project): Buffer {
  const deleteExport = () => runInContainer(project, ['rm', '-rf', CONTAINER_EXPORT_DIR]);
  deleteExport();
  const exported = drush(project, ['config:export', '-y', `--destination=${CONTAINER_EXPORT_DIR}`]);
  if (exported.exitCode !== 0) {
    throw new ConfigError(`drush config:export failed: ${exported.stderr.trim().slice(-ERROR_LENGTH)}`);
  }
  const archive = runInContainer(project, ['tar', '-C', CONTAINER_EXPORT_DIR, '-cf', '-', '.']);
  deleteExport();
  if (archive.exitCode !== 0) {
    throw new ConfigError(`Could not copy the config export: ${archive.stderr.slice(-ERROR_LENGTH)}`);
  }
  return archive.stdout;
}

/** Replaces a folder with the active config of the site, and returns the number of items. */
export function exportConfig(project: Project, destination: string): number {
  const archive = archiveActiveConfig(project);
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(destination, { recursive: true });
  const unpacked = spawnSync('tar', ['-xf', '-', '-C', destination], { input: archive });
  if (unpacked.status !== 0) throw new ConfigError(`Could not unpack the config export: ${unpacked.stderr}`);
  return listYamlFiles(destination).length;
}

function mergeChange(sync: string, before: string, after: string, scratchDir: string): string | typeof CONFLICT {
  const paths = [sync, before, after].map((text, index) => {
    const path = join(scratchDir, `merge-${index}`);
    writeFileSync(path, text);
    return path;
  });
  const merged = spawnSync('git', ['merge-file', '-p', ...paths], { encoding: 'utf8' });
  paths.forEach((path) => rmSync(path, { force: true }));
  if (merged.status === null || merged.status > MAX_MERGE_CONFLICTS) {
    throw new ConfigError(`git merge-file failed: ${merged.stderr}`);
  }
  return merged.status === 0 ? merged.stdout : CONFLICT;
}

/** What the sync folder should hold after the run's change, leaving out drift that was there before. */
function wantedInSync({ before, after, sync }: ConfigVersions, scratchDir: string): string | null | typeof CONFLICT {
  if (after === null || sync === after) return after;
  if (sync === null) return before === null ? after : CONFLICT;
  return mergeChange(sync, before ?? '', after, scratchDir);
}

function describeChange({ before, after }: ConfigVersions): ConfigChange {
  if (before === null) return 'added';
  return after === null ? 'deleted' : 'changed';
}

function writeOrDelete(path: string, content: string | null): void {
  if (content === null) {
    rmSync(path);
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

/** Lists the config that changed between two exports, and adds it to the sync folder when asked to. */
export function compareConfig(before: string, after: string, syncDir: string, shouldWrite: boolean): ConfigResult[] {
  const applyChange = (file: string, versions: ConfigVersions): ConfigState => {
    const wanted = wantedInSync(versions, dirname(before));
    if (wanted === CONFLICT) return 'conflict';
    if (wanted === versions.sync) return 'in sync folder';
    if (!shouldWrite) return 'not exported';
    writeOrDelete(join(syncDir, file), wanted);
    return 'written';
  };
  const files = [...new Set([...listYamlFiles(before), ...listYamlFiles(after)])].sort();
  return files.flatMap((file) => {
    const versions = {
      before: readOrNull(join(before, file)),
      after: readOrNull(join(after, file)),
      sync: readOrNull(join(syncDir, file)),
    };
    if (versions.before === versions.after) return [];
    const state = applyChange(file, versions);
    const ok = state === 'in sync folder' || state === 'written';
    return [{ name: file.replace(/\.yml$/, ''), ok, change: describeChange(versions), state }];
  });
}

/** Lists the config that changed since the run's baseline. */
export function compareWithBaseline(project: Project, runDir: string, shouldWrite: boolean): ConfigResult[] {
  const before = baselineDir(runDir);
  if (!existsSync(before)) {
    throw new UsageError('No config baseline for this run. Run `nune config --baseline` before you change any config.');
  }
  const syncDir = join(project.repoRoot, project.config.configSync ?? DEFAULT_SYNC_DIR);
  if (!existsSync(syncDir)) throw new ConfigError(`${syncDir} does not exist. Set configSync in the project config.`);
  const after = join(runDir, 'config-after');
  exportConfig(project, after);
  return compareConfig(before, after, syncDir, shouldWrite);
}
