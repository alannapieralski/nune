import { listFlag } from '../../core/args.js';
import type { CommandInput, CommandOutcome } from '../../core/command.js';
import { EXIT, UsageError } from '../../core/errors.js';
import type { CheckDefinition } from '../../core/project/config_types.js';
import { HOUSE_RULES, runChecks } from '../../checks/runner/check.js';
import type { CheckResult } from '../../checks/runner/check_result.js';
import { failuresIn } from '../command_input.js';

function assertKnown(names: string[], checks: Record<string, CheckDefinition>): void {
  const unknown = names.find((name) => !checks[name] && name !== HOUSE_RULES);

  if (unknown === undefined) {
    return;
  }

  const configured = Object.keys(checks).join(', ') || 'none';
  throw new UsageError(`Unknown check "${unknown}". Configured: ${configured}.`);
}

function assertCanRun(names: string[], isChangedOnly: boolean): void {
  if (names.includes(HOUSE_RULES) && !isChangedOnly) {
    throw new UsageError(`${HOUSE_RULES} only checks new lines. Run \`nune check --changed --only ${HOUSE_RULES}\`.`);
  }
}

function rerunCommand(name: string, isChangedOnly: boolean): string {
  if (isChangedOnly) {
    return `nune check --changed --only ${name}`;
  }

  return `nune check --only ${name}`;
}

function failedReport(results: CheckResult[], failed: CheckResult[], rerun: string): CommandOutcome {
  const failedNames = failed.map(({ name }) => name).join(', ');

  return {
    exitCode: EXIT.failed,
    summary: `${failed.length} of ${results.length} checks failed: ${failedNames}.`,
    results,
    next: rerun,
  };
}

function passedSummary(results: CheckResult[]): string {
  const skipped = results.filter((result) => result.skipped);
  const skippedNames = skipped.map(({ name }) => name).join(', ');

  if (skipped.length === 0) {
    return `${results.length} checks passed.`;
  }

  if (skipped.length === results.length) {
    return `Nothing was checked: no changed files for ${skippedNames}.`;
  }

  return `${results.length - skipped.length} of ${results.length} checks passed. Skipped, no changed files: ${skippedNames}.`;
}

function report(results: CheckResult[], isChangedOnly: boolean): CommandOutcome {
  const failed = failuresIn(results);
  const [firstFailed] = failed;

  if (firstFailed) {
    const command = rerunCommand(firstFailed.name, isChangedOnly);

    return failedReport(results, failed, `Fix ${firstFailed.name}, then rerun \`${command}\`.`);
  }

  if (results.length === 0) {
    const summary = 'Nothing was checked: no checks are configured.';

    return {
      exitCode: EXIT.ok,
      summary,
      results,
      next: 'Add checks to the project config.',
    };
  }

  return {
    exitCode: EXIT.ok,
    summary: passedSummary(results),
    results,
    next: 'No failures.',
  };
}

async function check({ stack, project, run, flags }: CommandInput): Promise<CommandOutcome> {
  const only = listFlag(flags, 'only');

  assertKnown(only ?? [], project.config.checks ?? {});

  const isChangedOnly = flags.changed === true;

  assertCanRun(only ?? [], isChangedOnly);

  const results = await runChecks(project, {
    isChangedOnly,
    only,
    base: run?.base,
    houseRules: stack,
  });

  return report(results, isChangedOnly);
}

export {
  check,
};
