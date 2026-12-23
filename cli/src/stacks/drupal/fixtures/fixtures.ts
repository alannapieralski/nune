import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { writeJsonFile } from '../../../canon/core/data/files.js';
import { ConfigError } from '../../../canon/core/errors.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { NOTHING_REMOVED, type FixtureRecord, type FixtureRemoval } from '../../../canon/core/stack.js';
import createEntities from './create_entities.php';
import type { FixtureSpec } from './parse.js';
import removeEntities from './remove_entities.php';
import { runScript } from './script.js';

type FixtureUrl = {
  name: string;
  url: string;
};

function recordFile(runDir: string): string {
  return join(runDir, 'fixtures.json');
}

/** The fixtures that are on the site now. */
function readFixtures(runDir: string): FixtureRecord[] {
  if (!existsSync(recordFile(runDir))) {
    return [];
  }

  return JSON.parse(readFileSync(recordFile(runDir), 'utf8'));
}

function fixtureUrl(runDir: string, name: string): string | undefined {
  const fixture = readFixtures(runDir).find((record) => record.name === name);

  return fixture?.url ?? undefined;
}

function fixtureUserId(runDir: string, name: string): string | undefined {
  const user = readFixtures(runDir).find((record) => record.type === 'user' && record.name === name);

  return user?.id;
}

function removeFixtures(project: Project, runDir: string): FixtureRemoval {
  const records = readFixtures(runDir);

  if (records.length === 0) {
    return NOTHING_REMOVED;
  }

  const newestFirst = [...records].reverse();
  const { readMessages, error } = runScript(project, newestFirst, removeEntities);
  const removedIds = new Set(readMessages('REMOVED').map(({ uuid }) => uuid));
  const left = records.filter(({ uuid }) => !removedIds.has(uuid));

  writeJsonFile(recordFile(runDir), left);

  let remainingError = '';

  if (left.length > 0) {
    remainingError = error;
  }

  return {
    removed: records.length - left.length,
    left,
    error: remainingError,
  };
}

function removeAndFail(project: Project, runDir: string, error: string): never {
  const { left } = removeFixtures(project, runDir);
  let leftover = 'Nothing was left behind.';

  if (left.length > 0) {
    leftover = `${left.length} created items could not be removed.`;
  }

  throw new ConfigError(`Fixtures failed: ${error}. ${leftover}`);
}

function withUrls(created: FixtureRecord[], urls: FixtureUrl[]): FixtureRecord[] {
  const urlsByName = new Map(urls.map(({ name, url }) => [name, url]));

  return created.map((record) => ({
    ...record,
    url: urlsByName.get(record.name) ?? null,
  }));
}

/** Replaces the run's fixtures. When one fails, removes those already created. */
function createFixtures(project: Project, runDir: string, specs: FixtureSpec[]): FixtureRecord[] {
  const previous = removeFixtures(project, runDir);

  if (previous.left.length > 0) {
    throw new ConfigError(`Could not remove the previous fixtures: ${previous.error}`);
  }

  const { readMessages, error } = runScript(project, specs, createEntities);
  const records = withUrls(readMessages('CREATED'), readMessages('URL'));

  writeJsonFile(recordFile(runDir), records);

  if (readMessages('DONE').length === 1) {
    return records;
  }

  return removeAndFail(project, runDir, error);
}

export {
  createFixtures,
  fixtureUrl,
  fixtureUserId,
  readFixtures,
  removeFixtures,
};
