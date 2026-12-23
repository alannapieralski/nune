import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CommandInput, CommandOutcome } from '../../../canon/core/command.js';
import { EXIT, UsageError } from '../../../canon/core/errors.js';
import { lastLines } from '../../../canon/core/text/text.js';
import { assertSafeDrush, runDrush } from '../drush/drush.js';

type Excerpt = {
  text: string;
  isCut: boolean;
};

const STDOUT_LINES = 40;
const STDERR_LINES = 10;
const STDOUT_LENGTH = 2000;
const STDERR_LENGTH = 800;

function endOf(output: string, lineCount: number, length: number): Excerpt {
  const allText = lastLines(output, Infinity);
  const text = lastLines(output, lineCount).slice(-length);

  return {
    text,
    isCut: text !== allText,
  };
}

function saveOutput(reportDir: string, stdout: string, stderr: string): string {
  const path = join(reportDir, `drush-${Date.now()}.txt`);

  mkdirSync(reportDir, {
    recursive: true,
  });

  writeFileSync(path, `${stdout}\n${stderr}`);

  return path;
}

function drush({ project, args, reportDir }: CommandInput): CommandOutcome {
  if (args.length === 0) {
    throw new UsageError('Usage: nune drush <command> [args]');
  }

  assertSafeDrush(args);

  const { exitCode, stdout, stderr } = runDrush(project, args);
  const shownStdout = endOf(stdout.toString(), STDOUT_LINES, STDOUT_LENGTH);
  const shownStderr = endOf(stderr, STDERR_LINES, STDERR_LENGTH);
  let cutNote = '';
  let next = 'Carry on.';
  let nextAfterFailure = 'Read stderr, then rerun.';

  if (shownStdout.isCut || shownStderr.isCut) {
    cutNote = ' Only the end of the output is shown.';
    next = `Full output: ${saveOutput(reportDir, stdout.toString(), stderr)}`;
    nextAfterFailure = `${nextAfterFailure} ${next}`;
  }

  const results = {
    exitCode,
    stdout: shownStdout.text,
    stderr: shownStderr.text,
  };

  if (exitCode !== 0) {
    return {
      exitCode: EXIT.failed,
      summary: `drush ${args[0]} failed (exit ${exitCode}).${cutNote}`,
      results,
      next: nextAfterFailure,
    };
  }

  return {
    exitCode: EXIT.ok,
    summary: `drush ${args[0]} finished.${cutNote}`,
    results,
    next,
  };
}

export {
  drush,
};
