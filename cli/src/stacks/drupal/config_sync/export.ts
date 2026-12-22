import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigError } from '../../../canon/core/errors.js';
import { ERROR_TEXT_LENGTH } from '../../../canon/core/limits.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { runDrush, runInContainer } from '../drush/drush.js';

const CONTAINER_EXPORT_DIR = '/tmp/nune-config-export';
const YAML_SUFFIX = '.yml';
const BEFORE_FOLDER = 'config-before';
const AFTER_FOLDER = 'config-after';

function baselineDir(runDir: string): string {
  return join(runDir, BEFORE_FOLDER);
}

function listYamlFiles(dir: string): string[] {
  const files = readdirSync(dir, {
    recursive: true,
    encoding: 'utf8',
  });

  return files.filter((file) => file.endsWith(YAML_SUFFIX)).sort();
}

function deleteContainerExport(project: Project): void {
  runInContainer(project, ['rm', '-rf', CONTAINER_EXPORT_DIR]);
}

function exportInContainer(project: Project): void {
  const exported = runDrush(project, ['config:export', '-y', `--destination=${CONTAINER_EXPORT_DIR}`]);

  if (exported.exitCode !== 0) {
    const reason = exported.stderr.trim().slice(-ERROR_TEXT_LENGTH);
    throw new ConfigError(`drush config:export failed: ${reason}`);
  }
}

function archiveActiveConfig(project: Project): Buffer {
  deleteContainerExport(project);
  exportInContainer(project);

  const archive = runInContainer(project, ['tar', '-C', CONTAINER_EXPORT_DIR, '-cf', '-', '.']);

  deleteContainerExport(project);

  if (archive.exitCode !== 0) {
    throw new ConfigError(`Could not copy the config export: ${archive.stderr.slice(-ERROR_TEXT_LENGTH)}`);
  }

  return archive.stdout;
}

/** Replaces a folder with the active config of the site, and returns the number of items. */
function exportConfig(project: Project, destination: string): number {
  const archive = archiveActiveConfig(project);

  rmSync(destination, {
    recursive: true,
    force: true,
  });

  mkdirSync(destination, {
    recursive: true,
  });

  const unpacked = spawnSync('tar', ['-xf', '-', '-C', destination], {
    input: archive,
  });

  if (unpacked.status !== 0) {
    throw new ConfigError(`Could not unpack the config export: ${unpacked.stderr}`);
  }

  return listYamlFiles(destination).length;
}

export {
  AFTER_FOLDER,
  baselineDir,
  BEFORE_FOLDER,
  YAML_SUFFIX,
  exportConfig,
  listYamlFiles,
};
