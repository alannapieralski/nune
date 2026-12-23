import { join } from 'node:path';
import { findInputFile, readInputFile, requireRun } from '../../../canon/commands/command_input.js';
import type { CommandInput, CommandOutcome } from '../../../canon/core/command.js';
import { EXIT } from '../../../canon/core/errors.js';
import type { FixtureRecord } from '../../../canon/core/stack.js';
import { createFixtures, readFixtures } from '../fixtures/fixtures.js';
import { parseFixtures } from '../fixtures/parse.js';

const DEFAULT_FIXTURE_FILE = 'fixtures.yml';
const REMOVAL_NOTE = '`nune stop` removes them.';

function describeReplaced(replaced: FixtureRecord[]): string {
  if (replaced.length === 0) {
    return '';
  }

  const names = replaced.map(({ name }) => name).join(', ');

  return ` Removed the ${replaced.length} seeded before: ${names}. To have both, put them in one file.`;
}

function suggestNext(records: FixtureRecord[]): string {
  const page = records.find(({ url, type }) => url && type === 'node');

  if (!page) {
    return REMOVAL_NOTE;
  }

  return `Check one with \`nune page @${page.name}\`. ${REMOVAL_NOTE}`;
}

function seed({ project, run, args: [fileName] }: CommandInput): CommandOutcome {
  const { runDir } = requireRun(run, ', so the fixtures can be removed again');
  let path = join(runDir, DEFAULT_FIXTURE_FILE);

  if (fileName) {
    path = findInputFile(fileName, runDir);
  }

  const specs = parseFixtures(readInputFile(path, 'fixture'));
  const replaced = readFixtures(runDir);
  const records = createFixtures(project, runDir, specs);

  return {
    exitCode: EXIT.ok,
    summary: `Created ${records.length} fixtures.${describeReplaced(replaced)}`,
    results: records,
    next: suggestNext(records),
  };
}

export {
  seed,
};
