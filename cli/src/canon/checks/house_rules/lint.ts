import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Stack, HouseRule } from '../../core/stack.js';
import { ConfigError, messageOf } from '../../core/errors.js';
import type { AddedLines } from '../../core/git/changes.js';
import type { ProjectConfig, RuleDefinition } from '../../core/project/config_types.js';
import type { CheckError } from '../errors/parse_errors.js';
import { extensionOf, findPattern } from './rule.js';

type StackRules = Pick<Stack, 'type' | 'houseRules'>;

const GENERATED_FOLDER = /(^|\/)(dist|node_modules|vendor)\//;
const LEADING_WHITESPACE = /^\s*/;

function parseRule(definition: RuleDefinition): HouseRule {
  const isComplete = definition?.name && definition.pattern && definition.message;

  if (!isComplete || !Array.isArray(definition.ext)) {
    throw new ConfigError('Each entry in rules needs name, ext, pattern and message.');
  }

  const { name, ext, pattern, message } = definition;

  try {
    return {
      name,
      ext,
      message,
      find: findPattern(new RegExp(pattern, 'gm')),
    };
  } catch (error) {
    throw new ConfigError(`Rule ${name}: ${messageOf(error)}`);
  }
}

function rulesFor(config: ProjectConfig, { type, houseRules }: StackRules): HouseRule[] {
  const projectRules = (config.rules ?? []).map(parseRule);

  if (config.type !== type) {
    return projectRules;
  }

  return [...houseRules, ...projectRules];
}

/** The line a match is on, counting from its first character that is not whitespace. */
function lineOfMatch(text: string, matchIndex: number): number {
  const [leadingSpace = ''] = LEADING_WHITESPACE.exec(text.slice(matchIndex)) ?? [];
  const textBeforeMatch = text.slice(0, matchIndex + leadingSpace.length);

  return textBeforeMatch.split('\n').length;
}

function lintText(text: string, file: string, rules: HouseRule[], isNew: (line: number) => boolean): CheckError[] {
  const applicableRules = rules.filter((rule) => rule.ext.includes(extensionOf(file)));

  return applicableRules.flatMap(({ name, message, find }) => {
    const lines = find(text).map((matchIndex) => lineOfMatch(text, matchIndex));
    const newLines = lines.filter(isNew);

    return newLines.map((line) => ({
      file,
      line,
      rule: name,
      message,
    }));
  });
}

function lintChanged(repoRoot: string, files: string[], added: AddedLines, rules: HouseRule[]): CheckError[] {
  function isLinted(file: string): boolean {
    const hasRules = rules.some((rule) => rule.ext.includes(extensionOf(file)));

    return hasRules && !GENERATED_FOLDER.test(file);
  }

  return files.filter(isLinted).flatMap((file) => {
    const text = readFileSync(resolve(repoRoot, file), 'utf8');

    return lintText(text, file, rules, (line) => added.has(file, line));
  });
}

export {
  lintChanged,
  lintText,
  rulesFor,
  type StackRules,
};
