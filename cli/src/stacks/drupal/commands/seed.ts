import { join, resolve } from 'node:path';
import { readInputFile, requireRun } from '../../../canon/commands/command_input.js';
import type { CommandInput, CommandOutcome } from '../../../canon/core/command.js';
import { EXIT } from '../../../canon/core/errors.js';
import type { FixtureRecord } from '../../../canon/core/stack.js';
import { createFixtures } from '../fixtures/fixtures.js';
import { parseFixtures } from '../fixtures/parse.js';

const DEFAULT_FIXTURE_FILE = 'fixtures.yml';
const REMOVAL_NOTE = '`nune stop` removes them.';

function fixtureFile(runDir: string, path?: string): string {
  if (path) {
    return resolve(process.cwd(), path);
  }

  return join(runDir, DEFAULT_FIXTURE_FILE);
}

function suggestNext(records: FixtureRecord[]): string {
  const page = records.find(({ url, type }) => url && type === 'node');

  if (!page) {
    return REMOVAL_NOTE;
  }

  return `Check one with \`nune page @${page.name}\`. ${REMOVAL_NOTE}`;
}

function seed({ project, run, args: [path] }: CommandInput): CommandOutcome {
  const { runDir } = requireRun(run, ', so the fixtures can be removed again');
  const specs = parseFixtures(readInputFile(fixtureFile(runDir, path), 'fixture'));
  const records = createFixtures(project, runDir, specs);

  return {
    exitCode: EXIT.ok,
    summary: `Created ${records.length} fixtures.`,
    results: records,
    next: suggestNext(records),
  };
}

export {
  seed,
};
