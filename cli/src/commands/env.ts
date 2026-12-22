import { checkEnv, fixEnv } from '../backends/drupal/env.js';
import { EXIT } from '../core/errors.js';
import { failuresIn, type Command } from './command.js';

const SUMMARY_LENGTH = 600;
const SITE_CHECKS = ['site', 'drush'];

export const env: Command = async ({ project, reportDir, flags }) => {
  if (flags.fix) fixEnv(project, reportDir);
  const results = await checkEnv(project);
  const failed = failuresIn(results);
  if (failed.length === 0) {
    return { exitCode: EXIT.ok, summary: 'The local site is ready.', results, next: 'Start the work.' };
  }
  const isSiteDown = failed.some(({ name }) => SITE_CHECKS.includes(name));
  const problems = failed.map(({ name, detail }) => `${name} (${detail})`).join('; ');
  return {
    exitCode: isSiteDown ? EXIT.unreachable : EXIT.failed,
    summary: `Not ready: ${problems}`.slice(0, SUMMARY_LENGTH),
    results,
    next: failed[0]?.fix ?? 'Start the work.',
  };
};
