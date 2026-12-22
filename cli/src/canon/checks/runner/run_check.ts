import { resolve } from 'node:path';
import type { CheckDefinition, Project } from '../../core/project/config_types.js';
import { lastLines } from '../../core/text/text.js';
import { parseErrors, type CheckError } from '../errors/parse_errors.js';
import { commandFor } from './check_command.js';
import type { Changes, Outcome } from './check_result.js';
import { judgeNewLines } from './new_lines.js';
import { runShell, type ShellResult } from './run_shell.js';

const DEFAULT_TIMEOUT_SECONDS = 300;

const SKIPPED: Outcome = {
  ok: true,
  skipped: true,
  exitCode: null,
  output: 'skipped: no relevant changed files',
  errors: [],
};

function timedOutOutcome({ exitCode, output }: ShellResult, timeoutSeconds: number): Outcome {
  let errors: CheckError[] = [];

  if (exitCode !== 0) {
    errors = parseErrors(output);
  }

  const timedOutOutput = `${lastLines(output)}\n[timed out after ${timeoutSeconds}s]`;

  return {
    ok: false,
    exitCode,
    output: timedOutOutput,
    errors,
  };
}

function failedOutcome({ exitCode, output }: ShellResult): Outcome {
  return {
    ok: false,
    exitCode,
    output: lastLines(output),
    errors: parseErrors(output),
  };
}

async function runCheck(check: CheckDefinition, project: Project, changes: Changes | null): Promise<Outcome> {
  const command = commandFor(check, changes);

  if (command === null) {
    return SKIPPED;
  }

  const cwd = resolve(project.repoRoot, check.cwd ?? '.');
  const timeoutSeconds = check.timeout ?? DEFAULT_TIMEOUT_SECONDS;
  const result = await runShell(command, cwd, timeoutSeconds);

  if (result.hasTimedOut) {
    return timedOutOutcome(result, timeoutSeconds);
  }

  if (result.exitCode === 0) {
    return {
      ok: true,
      exitCode: result.exitCode,
      output: lastLines(result.output),
      errors: [],
    };
  }

  if (!changes || !check.newLinesOnly) {
    return failedOutcome(result);
  }

  const allErrors = parseErrors(result.output, Infinity);

  if (allErrors.length === 0) {
    return failedOutcome(result);
  }

  return {
    exitCode: result.exitCode,
    ...judgeNewLines(allErrors, {
      cwd,
      project,
    }, changes),
  };
}

export {
  runCheck,
};
