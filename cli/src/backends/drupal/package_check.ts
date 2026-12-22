import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Project } from '../../core/config.js';
import { lastLineOf, runInContainer } from './drush.js';
import type { EnvCheck } from './env.js';

type Package = { name: string; version: string; source?: { reference?: string } };
type LockFile = { packages: Package[]; 'packages-dev'?: Package[] };
type InstalledFile = { packages: Package[]; dev?: boolean };

const INSTALLED_FILE = 'vendor/composer/installed.json';
const EXAMPLES_SHOWN = 3;

/** The version of a package, with the commit for a dev branch, whose version never changes. */
const exactVersion = ({ version, source }: Package) =>
  (version.includes('dev') ? `${version}#${source?.reference}` : version);

function wantedPackages(lock: LockFile, installed: InstalledFile): Package[] {
  const hasDevPackages = installed.dev !== false;
  return hasDevPackages ? [...lock.packages, ...(lock['packages-dev'] ?? [])] : lock.packages;
}

const failure = (detail: string): EnvCheck => ({
  name: 'packages',
  ok: false,
  detail,
  fix: 'Run composer install in the container, then drush cr',
});

/** Compares the installed packages with composer.lock, when the project has one. */
export function checkPackages(project: Project): EnvCheck[] {
  const lockFile = join(project.repoRoot, 'composer.lock');
  if (!existsSync(lockFile)) return [];
  const { exitCode, stdout, stderr } = runInContainer(project, ['cat', INSTALLED_FILE]);
  if (exitCode !== 0) return [failure(`Cannot read ${INSTALLED_FILE}: ${lastLineOf(stderr)}`)];
  const lock: LockFile = JSON.parse(readFileSync(lockFile, 'utf8'));
  const installed: InstalledFile = JSON.parse(stdout.toString());
  const installedVersions = new Map(installed.packages.map((entry) => [entry.name, exactVersion(entry)]));
  const wanted = wantedPackages(lock, installed);
  const different = wanted.filter((entry) => installedVersions.get(entry.name) !== exactVersion(entry));
  if (different.length === 0) {
    return [{ name: 'packages', ok: true, detail: `${wanted.length} packages match composer.lock` }];
  }
  const examples = different.slice(0, EXAMPLES_SHOWN).map((entry) =>
    `${entry.name} ${installedVersions.get(entry.name) ?? 'missing'}, lock has ${exactVersion(entry)}`);
  return [failure(`${different.length} packages differ from composer.lock: ${examples.join('; ')}`)];
}
