import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readTextOrNull } from '../../../canon/core/data/files.js';
import { ConfigError, UsageError } from '../../../canon/core/errors.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { drupalConfig } from '../config_types.js';
import { AFTER_FOLDER, baselineDir, exportConfig, listYamlFiles, YAML_SUFFIX } from './export.js';
import { CONFLICT, wantedInSync, type ConfigVersions } from './merge.js';

type ConfigChange = 'added' | 'changed' | 'deleted';
type ConfigState = 'in sync folder' | 'not exported' | 'written' | 'conflict';
type ConfigResult = {
  name: string;
  ok: boolean;
  change: ConfigChange;
  state: ConfigState;
};
type Comparison = {
  before: string;
  after: string;
  syncDir: string;
  shouldWrite: boolean;
};

const DEFAULT_SYNC_DIR = 'config/sync';
const SAFE_STATES: ConfigState[] = ['in sync folder', 'written'];

function describeChange({ before, after }: ConfigVersions): ConfigChange {
  if (before === null) {
    return 'added';
  }

  if (after === null) {
    return 'deleted';
  }

  return 'changed';
}

function writeOrDelete(path: string, content: string | null): void {
  if (content === null) {
    rmSync(path);

    return;
  }

  mkdirSync(dirname(path), {
    recursive: true,
  });

  writeFileSync(path, content);
}

function applyChange(file: string, versions: ConfigVersions, comparison: Comparison): ConfigState {
  const { before, syncDir, shouldWrite } = comparison;
  const wanted = wantedInSync(versions, dirname(before));

  if (wanted === CONFLICT) {
    return 'conflict';
  }

  if (wanted === versions.sync) {
    return 'in sync folder';
  }

  if (!shouldWrite) {
    return 'not exported';
  }

  writeOrDelete(join(syncDir, file), wanted);

  return 'written';
}

function readVersions(file: string, { before, after, syncDir }: Comparison): ConfigVersions {
  return {
    before: readTextOrNull(join(before, file)),
    after: readTextOrNull(join(after, file)),
    sync: readTextOrNull(join(syncDir, file)),
  };
}

function syncChangedFile(file: string, comparison: Comparison): ConfigResult[] {
  const versions = readVersions(file, comparison);

  if (versions.before === versions.after) {
    return [];
  }

  const state = applyChange(file, versions, comparison);
  const name = file.slice(0, -YAML_SUFFIX.length);

  return [{
    name,
    ok: SAFE_STATES.includes(state),
    change: describeChange(versions),
    state,
  }];
}

/** Lists the config that changed between two exports, and adds it to the sync folder when asked to. */
function syncChangedConfig(comparison: Comparison): ConfigResult[] {
  const exportedFiles = [...listYamlFiles(comparison.before), ...listYamlFiles(comparison.after)];
  const files = [...new Set(exportedFiles)].sort();

  return files.flatMap((file) => syncChangedFile(file, comparison));
}

/** Lists the config that changed since the run's baseline. */
function compareWithBaseline(project: Project, runDir: string, shouldWrite: boolean): ConfigResult[] {
  const before = baselineDir(runDir);

  if (!existsSync(before)) {
    throw new UsageError('No config baseline for this run. Run `nune config --baseline` before you change any config.');
  }

  const syncDir = join(project.repoRoot, drupalConfig(project).configSync ?? DEFAULT_SYNC_DIR);

  if (!existsSync(syncDir)) {
    throw new ConfigError(`${syncDir} does not exist. Set configSync in the project config.`);
  }

  const after = join(runDir, AFTER_FOLDER);

  exportConfig(project, after);

  return syncChangedConfig({
    before,
    after,
    syncDir,
    shouldWrite,
  });
}

export {
  syncChangedConfig,
  compareWithBaseline,
  type ConfigResult,
};
