import { isRecord } from '../../../canon/core/data/record.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { askDrush } from '../drush/drush.js';
import { COMPOSER_INSTALL_FIX, type EnvCheck } from './env_check.js';

const FIX_COMMAND = 'nune env --fix';
const DRIFTED_ITEMS_SHOWN = 5;

function checkBoot(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['status']);

  if (data?.bootstrap === 'Successful') {
    return {
      name: 'drush',
      ok: true,
      detail: `Drupal ${data['drupal-version']}`,
    };
  }

  return {
    name: 'drush',
    ok: false,
    detail: `Drupal did not boot: ${error || 'no bootstrap'}`,
    fix: `Check the containers are up, then run ${COMPOSER_INSTALL_FIX}`,
  };
}

function checkUpdates(project: Project): EnvCheck {
  const { data, error } = askDrush(project, ['updatedb:status']);

  if (!data) {
    return {
      name: 'updates',
      ok: false,
      detail: error,
    };
  }

  const pending = Object.keys(data).length;
  const detail = `${pending} database updates pending`;

  if (pending > 0) {
    return {
      name: 'updates',
      ok: false,
      detail,
      fix: FIX_COMMAND,
    };
  }

  return {
    name: 'updates',
    ok: true,
    detail,
  };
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
    return {
      name: 'config',
      ok: false,
      detail: error,
    };
  }

  const drifted = Object.keys(data);
  const detail = `${drifted.length} config items differ from sync`;

  if (drifted.length === 0) {
    return {
      name: 'config',
      ok: true,
      detail,
    };
  }

  return {
    name: 'config',
    ok: false,
    detail: `${detail}: ${listDrifted(drifted)}`,
    fix: `${FIX_COMMAND} (imports sync, discards unexported config)`,
  };
}

function searchIndexes(project: Project): Record<string, unknown>[] {
  const { data } = askDrush(project, ['search-api:status']);

  return Object.values(data ?? {}).filter(isRecord);
}

function checkIndex({ id, indexed, total }: Record<string, unknown>): EnvCheck {
  const name = `search:${id}`;
  const detail = `${indexed} of ${total} items indexed`;

  if (Number(indexed) >= Number(total)) {
    return {
      name,
      ok: true,
      detail,
    };
  }

  return {
    name,
    ok: false,
    detail,
    fix: FIX_COMMAND,
  };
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
