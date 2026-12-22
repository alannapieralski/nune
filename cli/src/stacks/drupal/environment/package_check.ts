import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Project } from '../../../canon/core/project/config_types.js';
import { lastLineOf } from '../../../canon/core/text/text.js';
import { runInContainer } from '../drush/drush.js';
import { COMPOSER_INSTALL_FIX, type EnvCheck } from './env_check.js';

type Package = {
  name: string;
  version: string;
  source?: {
    reference?: string;
  };
};
type LockFile = {
  packages: Package[];
  'packages-dev'?: Package[];
};
type InstalledFile = {
  packages: Package[];
  dev?: boolean;
};

const INSTALLED_FILE = 'vendor/composer/installed.json';
const EXAMPLES_SHOWN = 3;

/** The version of a package, with the commit for a dev branch, whose version never changes. */
function exactVersion({ version, source }: Package): string {
  if (version.includes('dev')) {
    return `${version}#${source?.reference}`;
  }

  return version;
}

function wantedPackages(lock: LockFile, installed: InstalledFile): Package[] {
  if (installed.dev === false) {
    return lock.packages;
  }

  return [...lock.packages, ...(lock['packages-dev'] ?? [])];
}

function failure(detail: string): EnvCheck {
  return {
    name: 'packages',
    ok: false,
    detail,
    fix: `Run ${COMPOSER_INSTALL_FIX}, then drush cr`,
  };
}

function comparePackages(lock: LockFile, installed: InstalledFile): EnvCheck {
  const installedVersions = new Map(installed.packages.map((entry) => [entry.name, exactVersion(entry)]));
  const wanted = wantedPackages(lock, installed);
  const different = wanted.filter((entry) => installedVersions.get(entry.name) !== exactVersion(entry));

  if (different.length === 0) {
    return {
      name: 'packages',
      ok: true,
      detail: `${wanted.length} packages match composer.lock`,
    };
  }

  const examples = different.slice(0, EXAMPLES_SHOWN).map((entry) => {
    const installedVersion = installedVersions.get(entry.name) ?? 'missing';

    return `${entry.name} ${installedVersion}, lock has ${exactVersion(entry)}`;
  });

  return failure(`${different.length} packages differ from composer.lock: ${examples.join('; ')}`);
}

/** Compares the installed packages with composer.lock, when the project has one. */
function checkPackages(project: Project): EnvCheck[] {
  const lockFile = join(project.repoRoot, 'composer.lock');

  if (!existsSync(lockFile)) {
    return [];
  }

  const { exitCode, stdout, stderr } = runInContainer(project, ['cat', INSTALLED_FILE]);

  if (exitCode !== 0) {
    return [failure(`Cannot read ${INSTALLED_FILE}: ${lastLineOf(stderr)}`)];
  }

  const lock: LockFile = JSON.parse(readFileSync(lockFile, 'utf8'));
  const installed: InstalledFile = JSON.parse(stdout.toString());

  return [comparePackages(lock, installed)];
}

export {
  checkPackages,
};
