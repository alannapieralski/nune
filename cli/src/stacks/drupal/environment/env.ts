import { existsSync } from 'node:fs';
import { ConfigError, GuardrailError, UsageError } from '../../../parent/core/errors.js';
import { isLocalUrl } from '../../../parent/core/guard.js';
import type { Project } from '../../../parent/core/project/config_types.js';
import { lastLineOf } from '../../../parent/core/text/text.js';
import { baselineDir } from '../config_sync/export.js';
import { runDrush } from '../drush/drush.js';
import { checkBoot, checkConfig, checkSearch, checkUpdates, searchIndexes } from './drush_checks.js';
import type { EnvCheck } from './env_check.js';
import { checkPackages } from './package_check.js';
import { checkSite } from './site_check.js';

/** Checks that the local site answers, boots and is up to date. */
async function checkEnv(project: Project): Promise<EnvCheck[]> {
  const { config } = project;

  if (!config.baseUrl) {
    throw new ConfigError('No baseUrl in the project config.');
  }

  if (!isLocalUrl(config.baseUrl)) {
    throw new GuardrailError(`Refused: ${config.baseUrl} is not a local host.`);
  }

  const site = await checkSite(config.baseUrl, config);
  const packages = checkPackages(project);
  const boot = checkBoot(project);

  if (!boot.ok) {
    return [site, ...packages, boot];
  }

  return [site, ...packages, boot, checkUpdates(project), checkConfig(project), ...checkSearch(project)];
}

/** Brings the site up to date with the code. The import discards config that is not exported. */
function fixEnv(project: Project, runDir: string): void {
  if (existsSync(baselineDir(runDir))) {
    throw new UsageError('This run has a config baseline, so importing sync could discard config you have not exported. Run `nune config --write` and `nune stop` first.');
  }

  const repairs = [['updatedb', '-y'], ['config:import', '-y'], ['cache:rebuild']];

  if (searchIndexes(project).length > 0) {
    repairs.push(['search-api:index']);
  }

  for (const args of repairs) {
    const { exitCode, stderr } = runDrush(project, args);

    if (exitCode !== 0) {
      throw new ConfigError(`drush ${args.join(' ')} failed: ${lastLineOf(stderr)}`);
    }
  }
}

export {
  checkEnv, fixEnv,
};
