import { addedLines, changedFiles } from '../../core/git/changes.js';
import { TRAILING_SLASHES } from '../../core/text/text.js';
import type { HouseRule } from '../../core/stack.js';
import type { Project } from '../../core/project/config_types.js';
import { ERROR_LIMIT } from '../errors/parse_errors.js';
import { lintChanged, rulesFor, type StackRules } from '../house_rules/lint.js';
import type { Changes, CheckResult, Outcome } from './check_result.js';
import { runCheck } from './run_check.js';

type CheckOptions = {
  isChangedOnly: boolean;
  only?: string[];
  base?: string;
  houseRules: StackRules;
};

const HOUSE_RULES = 'house-rules';

/** Whether a file is the excluded path itself, or is inside that folder. */
function isWithin(file: string, excludedPath: string): boolean {
  const path = excludedPath.replace(TRAILING_SLASHES, '');

  return file === path || file.startsWith(`${path}/`);
}

function findChanges({ config, repoRoot }: Project, base?: string): Changes {
  const excludedPaths = config.exclude ?? [];

  function isIncluded(file: string): boolean {
    return !excludedPaths.some((path) => isWithin(file, path));
  }

  const files = changedFiles(repoRoot, base).filter(isIncluded);

  return {
    files,
    added: addedLines(repoRoot, base),
  };
}

function checkHouseRules(repoRoot: string, rules: HouseRule[], { files, added }: Changes): Outcome {
  const errors = lintChanged(repoRoot, files, added, rules);
  let output = 'new lines are clean';

  if (errors.length > 0) {
    output = `${errors.length} new lines break house rules`;
  }

  return {
    ok: errors.length === 0,
    exitCode: null,
    output,
    errors: errors.slice(0, ERROR_LIMIT),
  };
}

async function timed(name: string, run: () => Outcome | Promise<Outcome>): Promise<CheckResult> {
  const startedAt = Date.now();
  const { ok, skipped, ...details } = await run();

  if (skipped) {
    return {
      name,
      ok,
      skipped,
      durationMs: 0,
      ...details,
    };
  }

  return {
    name,
    ok,
    durationMs: Date.now() - startedAt,
    ...details,
  };
}

async function runChecks(project: Project, options: CheckOptions): Promise<CheckResult[]> {
  const { isChangedOnly, only, base, houseRules } = options;

  function isWanted(name: string): boolean {
    return !only || only.includes(name);
  }

  let changes: Changes | null = null;

  if (isChangedOnly) {
    changes = findChanges(project, base);
  }

  const results: CheckResult[] = [];
  const rules = rulesFor(project.config, houseRules);

  if (changes && rules.length > 0 && isWanted(HOUSE_RULES)) {
    const houseRuleChanges = changes;

    results.push(await timed(HOUSE_RULES, () => checkHouseRules(project.repoRoot, rules, houseRuleChanges)));
  }

  for (const [name, check] of Object.entries(project.config.checks ?? {})) {
    if (isWanted(name)) {
      results.push(await timed(name, () => runCheck(check, project, changes)));
    }
  }

  return results;
}

export {
  HOUSE_RULES,
  runChecks,
};
