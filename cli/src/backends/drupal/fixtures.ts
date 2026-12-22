import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { UsageError } from '../../core/args.js';
import { ConfigError, type ProjectConfig } from '../../core/config.js';
import { drush } from './drupal.js';

export interface FixtureSpec { name: string; type: string; bundle?: string; fields: Record<string, unknown> }
export interface FixtureRecord { name: string; type: string; id: string; uuid: string; url: string | null }

const recordPath = (runDir: string) => join(runDir, 'fixtures.json');

export function readFixtures(runDir: string): FixtureRecord[] {
  return existsSync(recordPath(runDir)) ? JSON.parse(readFileSync(recordPath(runDir), 'utf8')) : [];
}

const saveFixtures = (runDir: string, records: FixtureRecord[]) => writeFileSync(recordPath(runDir), JSON.stringify(records, null, 2));

export function parseFixtures(text: string): FixtureSpec[] {
  const doc = parse(text) as unknown;
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new UsageError('A fixture file is a map of name to { type, bundle, fields }.');
  return Object.entries(doc as Record<string, any>).map(([name, def]) => {
    if (!/^[\w-]+$/.test(name)) throw new UsageError(`Fixture name "${name}" can only use letters, digits, _ and -.`);
    if (!def || typeof def.type !== 'string' || typeof def.fields !== 'object' || def.fields === null) throw new UsageError(`Fixture "${name}" needs type and fields.`);
    return { name, type: def.type, bundle: def.bundle, fields: def.fields };
  });
}

const CREATE = `
$resolve = function ($value) use (&$resolve, &$refs) {
  if (is_array($value)) { return array_map($resolve, $value); }
  if (!is_string($value) || !str_starts_with($value, '@')) { return $value; }
  if (str_starts_with($value, '@@')) { return substr($value, 1); }
  return $refs[substr($value, 1)] ?? throw new \\InvalidArgumentException("Unknown fixture $value. Define it earlier in the file.");
};
try {
  foreach ($specs as $spec) {
    $definition = \\Drupal::entityTypeManager()->getDefinition($spec['type']);
    $values = $definition->getKey('bundle') ? [$definition->getKey('bundle') => $spec['bundle'] ?? throw new \\InvalidArgumentException($spec['name'] . ' needs a bundle')] : [];
    $entity = \\Drupal::entityTypeManager()->getStorage($spec['type'])->create($values);
    foreach ($spec['fields'] as $field => $value) {
      if (!$entity->hasField($field)) { throw new \\InvalidArgumentException($spec['name'] . " has no field $field"); }
      $entity->set($field, $resolve($value));
    }
    if ($spec['type'] === 'user' && !isset($spec['fields']['status'])) { $entity->set('status', 1); }
    $moderation = 'content_moderation.moderation_information';
    if (!isset($spec['fields']['moderation_state']) && \\Drupal::hasService($moderation) && \\Drupal::service($moderation)->isModeratedEntity($entity)) {
      $entity->set('moderation_state', 'published');
    }
    $entity->save();
    $refs[$spec['name']] = $entity;
    print "\\nNUNE_CREATED:" . json_encode(['name' => $spec['name'], 'type' => $spec['type'], 'id' => (string) $entity->id(), 'uuid' => $entity->uuid(), 'url' => NULL]);
    if ($entity->hasLinkTemplate('canonical')) {
      print "\\nNUNE_URL:" . json_encode(['name' => $spec['name'], 'url' => $entity->toUrl()->toString()]);
    }
  }
  print "\\nNUNE_DONE:{}\\n";
}
catch (\\Throwable $e) {
  print "\\nNUNE_ERROR:" . json_encode(['message' => $e->getMessage()]) . "\\n";
}`;

const REMOVE = `
foreach ($specs as $spec) {
  try {
    \\Drupal::service('entity.repository')->loadEntityByUuid($spec['type'], $spec['uuid'])?->delete();
    print "\\nNUNE_REMOVED:" . json_encode(['uuid' => $spec['uuid']]) . "\\n";
  }
  catch (\\Throwable $e) {
    print "\\nNUNE_ERROR:" . json_encode(['message' => $spec['name'] . ': ' . $e->getMessage()]) . "\\n";
  }
}`;

function runScript(config: ProjectConfig, repoRoot: string, data: unknown, body: string) {
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64');
  const r = drush(config, repoRoot, ['php:script', '-'], `$specs = json_decode(base64_decode('${encoded}'), TRUE);\n$refs = [];\n${body}`);
  const lines = r.stdout.toString().split('\n');
  const read = (tag: string) => lines.filter((l) => l.startsWith(`NUNE_${tag}:`)).map((l) => JSON.parse(l.slice(tag.length + 6)));
  return { read, failure: r.code === 0 ? '' : r.stderr.trim().slice(0, 300) || `drush exit ${r.code}` };
}

export function removeFixtures(config: ProjectConfig, repoRoot: string, runDir: string): { removed: number; left: FixtureRecord[]; error: string } {
  const records = readFixtures(runDir);
  if (records.length === 0) return { removed: 0, left: [], error: '' };
  const { read, failure } = runScript(config, repoRoot, [...records].reverse(), REMOVE);
  const gone = new Set(read('REMOVED').map((r) => r.uuid));
  const left = records.filter((r) => !gone.has(r.uuid));
  saveFixtures(runDir, left);
  return { removed: records.length - left.length, left, error: left.length ? read('ERROR')[0]?.message ?? failure : '' };
}

export function createFixtures(config: ProjectConfig, repoRoot: string, runDir: string, specs: FixtureSpec[]): FixtureRecord[] {
  const previous = removeFixtures(config, repoRoot, runDir);
  if (previous.left.length) throw new ConfigError(`Could not remove the previous fixtures: ${previous.error}`);
  const { read, failure } = runScript(config, repoRoot, specs, CREATE);
  const urls = new Map(read('URL').map((u) => [u.name, u.url]));
  const records: FixtureRecord[] = read('CREATED').map((r) => ({ ...r, url: urls.get(r.name) ?? null }));
  saveFixtures(runDir, records);
  if (read('DONE').length === 1) return records;
  const cleanup = removeFixtures(config, repoRoot, runDir);
  const leftover = cleanup.left.length ? ` ${cleanup.left.length} created items could not be removed.` : ' Nothing was left behind.';
  throw new ConfigError(`Fixtures failed: ${read('ERROR')[0]?.message ?? failure}.${leftover}`);
}
