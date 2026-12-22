import { join, resolve } from 'node:path';
import { createFixtures, parseFixtures } from '../backends/drupal/fixtures.js';
import { EXIT } from '../core/errors.js';
import { readInputFile, requireRun, type Command } from './command.js';

export const seed: Command = ({ project, run, args: [path] }) => {
  const { runDir } = requireRun(run, ', so the fixtures can be removed again');
  const file = path ? resolve(process.cwd(), path) : join(runDir, 'fixtures.yml');
  const records = createFixtures(project, runDir, parseFixtures(readInputFile(file, 'fixture')));
  const page = records.find(({ url, type }) => url && type === 'node');
  const removal = '`nune stop` removes them.';
  return {
    exitCode: EXIT.ok,
    summary: `Created ${records.length} fixtures.`,
    results: records,
    next: page ? `Check one with \`nune page @${page.name}\`. ${removal}` : removal,
  };
};
