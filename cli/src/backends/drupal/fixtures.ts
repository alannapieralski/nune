import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { Project } from '../../core/config.js';
import { ConfigError, UsageError } from '../../core/errors.js';
import { isRecord } from '../../core/record.js';
import { drush } from './drush.js';
import { CREATE_ENTITIES, REMOVE_ENTITIES } from './fixture_scripts.js';

export type FixtureSpec = { name: string; type: string; bundle?: unknown; fields: object };
export type FixtureRecord = { name: string; type: string; id: string; uuid: string; url: string | null };
export type FixtureRemoval = { removed: number; left: FixtureRecord[]; error: string };

type ScriptMessages = {
  CREATED: FixtureRecord;
  URL: { name: string; url: string };
  REMOVED: { uuid: string };
  ERROR: { message: string };
  DONE: object;
};

export const NOTHING_REMOVED: FixtureRemoval = { removed: 0, left: [], error: '' };

const FIXTURE_NAME = /^[\w-]+$/;
const ERROR_LENGTH = 300;

const recordFile = (runDir: string) => join(runDir, 'fixtures.json');

/** The fixtures that are on the site now. */
export function readFixtures(runDir: string): FixtureRecord[] {
  return existsSync(recordFile(runDir)) ? JSON.parse(readFileSync(recordFile(runDir), 'utf8')) : [];
}

const saveFixtures = (runDir: string, records: FixtureRecord[]) =>
  writeFileSync(recordFile(runDir), JSON.stringify(records, null, 2));

function parseFixture([name, definition]: [string, unknown]): FixtureSpec {
  if (!FIXTURE_NAME.test(name)) {
    throw new UsageError(`Fixture name "${name}" can only use letters, digits, _ and -.`);
  }
  if (!isRecord(definition) || typeof definition.type !== 'string' || !isRecord(definition.fields)) {
    throw new UsageError(`Fixture "${name}" needs type and fields.`);
  }
  return { name, type: definition.type, bundle: definition.bundle, fields: definition.fields };
}

export function parseFixtures(text: string): FixtureSpec[] {
  const document: unknown = parse(text);
  if (!isRecord(document) || Array.isArray(document)) {
    throw new UsageError('A fixture file is a map of name to { type, bundle, fields }.');
  }
  return Object.entries(document).map(parseFixture);
}

/** Runs PHP on the site with the given entities as $specs, and reads the messages it prints. */
function runScript(project: Project, specs: object[], script: string) {
  const encodedSpecs = Buffer.from(JSON.stringify(specs)).toString('base64');
  const setup = `$specs = json_decode(base64_decode('${encodedSpecs}'), TRUE);\n$refs = [];\n`;
  const { exitCode, stdout, stderr } = drush(project, ['php:script', '-'], setup + script);
  const lines = stdout.toString().split('\n');
  const read = <Tag extends keyof ScriptMessages>(tag: Tag): ScriptMessages[Tag][] => {
    const prefix = `NUNE_${tag}:`;
    return lines.filter((line) => line.startsWith(prefix)).map((line) => JSON.parse(line.slice(prefix.length)));
  };
  const crash = exitCode === 0 ? '' : stderr.trim().slice(0, ERROR_LENGTH) || `drush exit ${exitCode}`;
  return { read, error: read('ERROR')[0]?.message ?? crash };
}

export function removeFixtures(project: Project, runDir: string): FixtureRemoval {
  const records = readFixtures(runDir);
  if (records.length === 0) return NOTHING_REMOVED;
  const { read, error } = runScript(project, [...records].reverse(), REMOVE_ENTITIES);
  const removedIds = new Set(read('REMOVED').map(({ uuid }) => uuid));
  const left = records.filter(({ uuid }) => !removedIds.has(uuid));
  saveFixtures(runDir, left);
  return { removed: records.length - left.length, left, error: left.length > 0 ? error : '' };
}

/** Replaces the run's fixtures. When one fails, removes those already created. */
export function createFixtures(project: Project, runDir: string, specs: FixtureSpec[]): FixtureRecord[] {
  const previous = removeFixtures(project, runDir);
  if (previous.left.length > 0) throw new ConfigError(`Could not remove the previous fixtures: ${previous.error}`);
  const { read, error } = runScript(project, specs, CREATE_ENTITIES);
  const urls = new Map(read('URL').map(({ name, url }) => [name, url]));
  const records = read('CREATED').map((record) => ({ ...record, url: urls.get(record.name) ?? null }));
  saveFixtures(runDir, records);
  if (read('DONE').length === 1) return records;
  const { left } = removeFixtures(project, runDir);
  const leftover = left.length > 0 ? `${left.length} created items could not be removed.` : 'Nothing was left behind.';
  throw new ConfigError(`Fixtures failed: ${error}. ${leftover}`);
}
