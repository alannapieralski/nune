import { failuresIn } from '../../../parent/commands/command_input.js';
import type { CommandInput, CommandOutcome } from '../../../parent/core/command.js';
import { EXIT } from '../../../parent/core/errors.js';
import { checkEnv, fixEnv } from '../environment/env.js';

const SUMMARY_LENGTH = 600;
const SITE_CHECKS = ['site', 'drush'];
const START_THE_WORK = 'Start the work.';

async function env({ project, reportDir, flags }: CommandInput): Promise<CommandOutcome> {
  if (flags.fix) {
    fixEnv(project, reportDir);
  }

  const results = await checkEnv(project);
  const failed = failuresIn(results);

  if (failed.length === 0) {
    return {
      exitCode: EXIT.ok,
      summary: 'The local site is ready.',
      results,
      next: START_THE_WORK,
    };
  }

  let exitCode: CommandOutcome['exitCode'] = EXIT.failed;

  if (failed.some(({ name }) => SITE_CHECKS.includes(name))) {
    exitCode = EXIT.unreachable;
  }

  const problems = failed.map(({ name, detail }) => `${name} (${detail})`).join('; ');
  const summary = `Not ready: ${problems}`.slice(0, SUMMARY_LENGTH);

  return {
    exitCode,
    summary,
    results,
    next: failed[0]?.fix ?? START_THE_WORK,
  };
}

export {
  env,
};
