import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import type { ProjectConfig, RuleDefinition } from '../core/config.js';
import { ConfigError, messageOf } from '../core/errors.js';
import type { AddedLines } from '../core/git.js';
import type { CheckError } from './parse_errors.js';

type Rule = { name: string; ext: string[]; message: string; find: (text: string) => number[] };

const TWIG_INCLUDE = /\{%-?\s*(?:include|embed)\b[\s\S]*?%\}/g;
const ENDS_WITH_ONLY = /\bonly\s*-?%\}$/;
const TWIG_TAG = /\{[{%][\s\S]*?[%}]\}/g;
const NESTED_TERNARY = /\?[^,?[\]]*:[^,?[\]]*\?|\?[^,?:[\]]*\([^,?()]*\?/;
const GENERATED_FOLDER = /(^|\/)(dist|node_modules|vendor)\//;

const extensionOf = (file: string) => extname(file).slice(1);

const findPattern = (pattern: RegExp) => (text: string) => [...text.matchAll(pattern)].map((match) => match.index);

const blankStrings = (text: string) => text.replace(/'[^']*'|"[^"]*"/g, (quoted) => ' '.repeat(quoted.length));

const blankShortOperators = (text: string) => text.replace(/\?\?|\?:/g, '  ');

const isNestedTernary = (tag: string) => NESTED_TERNARY.test(blankShortOperators(blankStrings(tag)));

const findIncludesWithoutOnly = (text: string) =>
  [...text.matchAll(TWIG_INCLUDE)].filter(([tag]) => !ENDS_WITH_ONLY.test(tag)).map((match) => match.index);

const findNestedTernaries = (text: string) =>
  [...text.matchAll(TWIG_TAG)].filter(([tag]) => isNestedTernary(tag)).map((match) => match.index);

const HOUSE_RULES: Rule[] = [
  {
    name: 'twig-include-only',
    ext: ['twig'],
    message: 'Add the only keyword to include and embed.',
    find: findIncludesWithoutOnly,
  },
  {
    name: 'twig-nested-ternary',
    ext: ['twig'],
    message: 'No nested ternaries. Set a variable at the top of the file.',
    find: findNestedTernaries,
  },
  {
    name: 'twig-raw-field-value',
    ext: ['twig'],
    message: 'Raw field value used for output. Print content.field_x, or use |field_display_value for plain text.',
    find: findPattern(/\{\{-?\s*[\w.]+\.field_\w+(?:\.\w+)*\.value\s*(?:\|[^}]*)?\}\}/g),
  },
  {
    name: 'twig-deprecated-helper',
    ext: ['twig'],
    message: 'Deprecated helper. Use has_value_any, field_display_value or field_comparison_value.',
    find: findPattern(/\bany_has_value\b|\|\s*field(?:_value)?(?!\w)/g),
  },
  {
    name: 'twig-inline-handler',
    ext: ['twig'],
    message: 'No inline event handlers or scripts.',
    find: findPattern(/\son(?:click|change|submit|load|key\w+|focus|blur)\s*=|<script\b/g),
  },
  {
    name: 'debug-output',
    ext: ['twig'],
    message: 'Remove debug output.',
    find: findPattern(/\b(?:dump|kint)\(/g),
  },
  {
    name: 'raw-hex-class',
    ext: ['twig', 'vue'],
    message: 'No raw hex in classes. Use a colour token.',
    find: findPattern(/-\[#[0-9a-fA-F]{3,8}\]/g),
  },
];

function parseRule(definition: RuleDefinition): Rule {
  if (!definition?.name || !Array.isArray(definition.ext) || !definition.pattern || !definition.message) {
    throw new ConfigError('Each entry in rules needs name, ext, pattern and message.');
  }
  const { name, ext, pattern, message } = definition;
  try {
    return { name, ext, message, find: findPattern(new RegExp(pattern, 'gm')) };
  } catch (error) {
    throw new ConfigError(`Rule ${name}: ${messageOf(error)}`);
  }
}

export function rulesFor(config: ProjectConfig): Rule[] {
  const houseRules = config.type === 'drupal' ? HOUSE_RULES : [];
  return [...houseRules, ...(config.rules ?? []).map(parseRule)];
}

/** The line a match is on, counting from its first character that is not whitespace. */
function lineOfMatch(text: string, matchIndex: number): number {
  const [leadingSpace = ''] = /^\s*/.exec(text.slice(matchIndex)) ?? [];
  return text.slice(0, matchIndex + leadingSpace.length).split('\n').length;
}

export function lintText(text: string, file: string, rules: Rule[], isNew: (line: number) => boolean): CheckError[] {
  return rules
    .filter((rule) => rule.ext.includes(extensionOf(file)))
    .flatMap(({ name, message, find }) => find(text)
      .map((matchIndex) => lineOfMatch(text, matchIndex))
      .filter(isNew)
      .map((line) => ({ file, line, rule: name, message })));
}

export function lintChanged(repoRoot: string, files: string[], added: AddedLines, rules: Rule[]): CheckError[] {
  const hasRules = (file: string) => rules.some((rule) => rule.ext.includes(extensionOf(file)));
  return files
    .filter((file) => hasRules(file) && !GENERATED_FOLDER.test(file))
    .flatMap((file) => {
      const text = readFileSync(resolve(repoRoot, file), 'utf8');
      return lintText(text, file, rules, (line) => added.has(file, line));
    });
}
