import { HOUSE_RULES, runChecks, type CheckResult } from '../checks/check.js';
import { listFlag } from '../core/args.js';
import type { CheckDefinition } from '../core/config.js';
import { EXIT, UsageError } from '../core/errors.js';
import { failuresIn, type Command, type CommandOutcome } from './command.js';

function assertKnown(names: string[], checks: Record<string, CheckDefinition>): void {
  const unknown = names.find((name) => !checks[name] && name !== HOUSE_RULES);
  if (unknown === undefined) return;
  throw new UsageError(`Unknown check "${unknown}". Configured: ${Object.keys(checks).join(', ') || 'none'}.`);
}

function report(results: CheckResult[]): CommandOutcome {
  const failed = failuresIn(results);
  const [firstFailed] = failed;
  if (firstFailed) {
    return {
      exitCode: EXIT.failed,
      summary: `${failed.length} of ${results.length} checks failed: ${failed.map(({ name }) => name).join(', ')}.`,
      results,
      next: `Fix ${firstFailed.name}, then rerun \`nune check --only ${firstFailed.name}\`.`,
    };
  }
  if (results.length === 0) {
    return {
      exitCode: EXIT.ok,
      summary: 'Nothing was checked: no checks are configured.',
      results,
      next: 'Add checks to the project config.',
    };
  }
  return { exitCode: EXIT.ok, summary: `${results.length} checks passed.`, results, next: 'Checks are clean.' };
}

export const check: Command = async ({ project, run, flags }) => {
  const only = listFlag(flags, 'only');
  assertKnown(only ?? [], project.config.checks ?? {});
  return report(await runChecks(project, { isChangedOnly: flags.changed === true, only, base: run?.base }));
};
