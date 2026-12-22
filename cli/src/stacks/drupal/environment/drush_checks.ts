import { isRecord } from '../../../canon/core/data/record.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { askDrush } from '../drush/drush.js';
import { COMPOSER_INSTALL_FIX, failedCheck, passedCheck, type EnvCheck } from './env_check.js';

const FIX_COMMAND = 'nune env --fix';
const DRIFTED_ITEMS_SHOWN = 5;

function checkBoot(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['status']);

  if (data?.bootstrap === 'Successful') {
    return passedCheck('drush', `Drupal ${data['drupal-version']}`);
  }

  const detail = `Drupal did not boot: ${error || 'no bootstrap'}`;

  return failedCheck('drush', detail, `Check the containers are up, then run ${COMPOSER_INSTALL_FIX}`);
}

function checkUpdates(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['updatedb:status']);

  if (!data) {
    return failedCheck('updates', error);
  }

  const pending = Object.keys(data).length;
  const detail = `${pending} database updates pending`;

  if (pending > 0) {
    return failedCheck('updates', detail, FIX_COMMAND);
  }

  return passedCheck('updates', detail);
}

function listDrifted(drifted: string[]): string {
  const shown = drifted.slice(0, DRIFTED_ITEMS_SHOWN).join(', ');

  if (drifted.length > DRIFTED_ITEMS_SHOWN) {
    return `${shown}, ...`;
  }

  return shown;
}

function checkConfig(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['config:status']);

  if (!data) {
    return failedCheck('config', error);
  }

  const drifted = Object.keys(data);
  const detail = `${drifted.length} config items differ from sync`;

  if (drifted.length === 0) {
    return passedCheck('config', detail);
  }

  const fix = `${FIX_COMMAND} (imports sync, discards unexported config)`;

  return failedCheck('config', `${detail}: ${listDrifted(drifted)}`, fix);
}

function searchIndexes(project: Project): Record<string, unknown>[] {
  const { data } = askDrush(project, ['search-api:status']);

  return Object.values(data ?? {}).filter(isRecord);
}

function checkIndex({ id, indexed, total }: Record<string, unknown>): EnvCheck {
  const name = `search:${id}`;
  const detail = `${indexed} of ${total} items indexed`;

  if (Number(indexed) >= Number(total)) {
    return passedCheck(name, detail);
  }

  return failedCheck(name, detail, FIX_COMMAND);
}

function checkSearch(project: Project): EnvCheck[] {
  return searchIndexes(project).map(checkIndex);
}

export {
  checkBoot,
  checkConfig,
  checkSearch,
  checkUpdates,
  searchIndexes,
};
