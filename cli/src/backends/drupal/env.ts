import { existsSync } from 'node:fs';
import type { Project } from '../../core/config.js';
import { ConfigError, GuardrailError, UsageError } from '../../core/errors.js';
import { isLocalUrl } from '../../core/guard.js';
import { isRecord } from '../../core/record.js';
import { baselineDir } from './config_sync.js';
import { askDrush, drush, lastLineOf } from './drush.js';
import { checkPackages } from './package_check.js';
import { checkSite } from './site_check.js';

export type EnvCheck = { name: string; ok: boolean; detail: string; fix?: string };

const FIX_COMMAND = 'nune env --fix';
const DRIFTED_ITEMS_SHOWN = 5;

function checkBoot(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['status']);
  if (data?.bootstrap === 'Successful') return { name: 'drush', ok: true, detail: `Drupal ${data['drupal-version']}` };
  return {
    name: 'drush',
    ok: false,
    detail: `Drupal did not boot: ${error || 'no bootstrap'}`,
    fix: 'Check the containers are up, then run composer install in the container',
  };
}

function checkUpdates(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['updatedb:status']);
  if (!data) return { name: 'updates', ok: false, detail: error };
  const pending = Object.keys(data).length;
  const detail = `${pending} database updates pending`;
  return pending > 0 ? { name: 'updates', ok: false, detail, fix: FIX_COMMAND } : { name: 'updates', ok: true, detail };
}

function checkConfig(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['config:status']);
  if (!data) return { name: 'config', ok: false, detail: error };
  const drifted = Object.keys(data);
  const detail = `${drifted.length} config items differ from sync`;
  if (drifted.length === 0) return { name: 'config', ok: true, detail };
  const shown = drifted.slice(0, DRIFTED_ITEMS_SHOWN).join(', ');
  const more = drifted.length > DRIFTED_ITEMS_SHOWN ? ', ...' : '';
  return {
    name: 'config',
    ok: false,
    detail: `${detail}: ${shown}${more}`,
    fix: `${FIX_COMMAND} (imports sync, discards unexported config)`,
  };
}

const searchIndexes = (project: Project) =>
  Object.values(askDrush(project, ['search-api:status']).data ?? {}).filter(isRecord);

const checkSearch = (project: Project) => searchIndexes(project).map(({ id, indexed, total }): EnvCheck => {
  const name = `search:${id}`;
  const detail = `${indexed} of ${total} items indexed`;
  const isComplete = Number(indexed) >= Number(total);
  return isComplete ? { name, ok: true, detail } : { name, ok: false, detail, fix: FIX_COMMAND };
});

/** Checks that the local site answers, boots and is up to date. */
export async function checkEnv(project: Project): Promise<EnvCheck[]> {
  const { config } = project;
  if (!config.baseUrl) throw new ConfigError('No baseUrl in the project config.');
  if (!isLocalUrl(config.baseUrl)) throw new GuardrailError(`Refused: ${config.baseUrl} is not a local host.`);
  const site = await checkSite(config.baseUrl, config);
  const packages = checkPackages(project);
  const boot = checkBoot(project);
  if (!boot.ok) return [site, ...packages, boot];
  return [site, ...packages, boot, checkUpdates(project), checkConfig(project), ...checkSearch(project)];
}

/** Brings the site up to date with the code. The import discards config that is not exported. */
export function fixEnv(project: Project, runDir: string): void {
  if (existsSync(baselineDir(runDir))) {
    throw new UsageError('This run has a config baseline, so importing sync could discard config you have not exported. Run `nune config --write` and `nune stop` first.');
  }
  const repairs = [['updatedb', '-y'], ['config:import', '-y'], ['cache:rebuild']];
  if (searchIndexes(project).length > 0) repairs.push(['search-api:index']);
  for (const args of repairs) {
    const { exitCode, stderr } = drush(project, args);
    if (exitCode !== 0) throw new ConfigError(`drush ${args.join(' ')} failed: ${lastLineOf(stderr)}`);
  }
}
