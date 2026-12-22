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

function failedReport(results: CheckResult[], failed: CheckResult[], firstFailed: CheckResult): CommandOutcome {
  const failedNames = failed.map(({ name }) => name).join(', ');

  return {
    exitCode: EXIT.failed,
    summary: `${failed.length} of ${results.length} checks failed: ${failedNames}.`,
    results,
    next: `Fix ${firstFailed.name}, then rerun \`nune check --only ${firstFailed.name}\`.`,
  };
}

function report(results: CheckResult[]): CommandOutcome {
  const failed = failuresIn(results);
  const [firstFailed] = failed;

  if (firstFailed) {
    return failedReport(results, failed, firstFailed);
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
    summary: `${results.length} checks passed.`,
    results,
    next: 'Checks are clean.',
  };
}

async function check({ stack, project, run, flags }: CommandInput): Promise<CommandOutcome> {
  const only = listFlag(flags, 'only');
  assertKnown(only ?? [], project.config.checks ?? {});
  const results = await runChecks(project, {
    isChangedOnly: flags.changed === true,
    only,
    base: run?.base,
    houseRules: stack,
  });

  return report(results);
}

export {
  check,
};
