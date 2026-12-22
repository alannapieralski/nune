import { filterToCwd } from '../../core/git/changes.js';
import { isSecretPath } from '../../core/guard.js';
import type { CheckDefinition } from '../../core/project/config_types.js';
import { extensionOf } from '../house_rules/rule.js';
import type { Changes } from './check_result.js';
import { shellQuote } from './run_shell.js';

const FILES_PLACEHOLDER = '{files}';
const EVERYTHING = '.';

/** The changed files a check should look at, relative to its folder. */
function relevantFiles({ cwd = '.', ext }: CheckDefinition, files: string[]): string[] {
  function isRelevant(file: string): boolean {
    const hasExtension = !ext || ext.includes(extensionOf(file));

    return !isSecretPath(file) && hasExtension;
  }

  return filterToCwd(files, cwd).filter(isRelevant);
}

/** The command with its files filled in, or null when no changed file is relevant. */
function commandFor(check: CheckDefinition, changes: Changes | null): string | null {
  if (!check.cmd.includes(FILES_PLACEHOLDER)) {
    return check.cmd;
  }

  let files = [EVERYTHING];

  if (changes) {
    files = relevantFiles(check, changes.files).map(shellQuote);
  }

  if (files.length === 0) {
    return null;
  }

  return check.cmd.split(FILES_PLACEHOLDER).join(files.join(' '));
}

export {
  commandFor,
};
