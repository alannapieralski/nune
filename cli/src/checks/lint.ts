import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import type { CheckError } from './check.js';
import { ConfigError, type ProjectConfig, type RuleDef } from '../core/config.js';
import type { AddedLines } from '../core/git.js';

interface Rule { name: string; ext: string[]; message: string; find: (text: string) => number[] }

const matches = (pattern: RegExp) => (text: string) => [...text.matchAll(pattern)].map((m) => m.index);

const blankStrings = (s: string) => s.replace(/'[^']*'|"[^"]*"/g, (m) => ' '.repeat(m.length));

function findIncludesWithoutOnly(text: string): number[] {
  return [...text.matchAll(/\{%-?\s*(?:include|embed)\b[\s\S]*?%\}/g)].filter((m) => !/\bonly\s*-?%\}$/.test(m[0])).map((m) => m.index);
}

function findNestedTernaries(text: string): number[] {
  return [...text.matchAll(/\{[{%][\s\S]*?[%}]\}/g)]
    .filter((m) => /\?[^,?[\]]*:[^,?[\]]*\?|\?[^,?:[\]]*\([^,?()]*\?/.test(blankStrings(m[0]).replace(/\?\?|\?:/g, '  ')))
    .map((m) => m.index);
}

const HOUSE_RULES: Rule[] = [
  { name: 'twig-include-only', ext: ['twig'], message: 'Add the only keyword to include and embed.', find: findIncludesWithoutOnly },
  { name: 'twig-nested-ternary', ext: ['twig'], message: 'No nested ternaries. Set a variable at the top of the file.', find: findNestedTernaries },
  { name: 'twig-raw-field-value', ext: ['twig'], message: 'Raw field value used for output. Print content.field_x, or use |field_display_value for plain text.', find: matches(/\{\{-?\s*[\w.]+\.field_\w+(?:\.\w+)*\.value\s*(?:\|[^}]*)?\}\}/g) },
  { name: 'twig-deprecated-helper', ext: ['twig'], message: 'Deprecated helper. Use has_value_any, field_display_value or field_comparison_value.', find: matches(/\bany_has_value\b|\|\s*field(?:_value)?(?!\w)/g) },
  { name: 'twig-inline-handler', ext: ['twig'], message: 'No inline event handlers or scripts.', find: matches(/\son(?:click|change|submit|load|key\w+|focus|blur)\s*=|<script\b/g) },
  { name: 'debug-output', ext: ['twig'], message: 'Remove debug output.', find: matches(/\b(?:dump|kint)\(/g) },
  { name: 'raw-hex-class', ext: ['twig', 'vue'], message: 'No raw hex in classes. Use a colour token.', find: matches(/-\[#[0-9a-fA-F]{3,8}\]/g) },
];

function parseRule(def: RuleDef): Rule {
  if (!def?.name || !Array.isArray(def.ext) || !def.pattern || !def.message) throw new ConfigError('Each entry in rules needs name, ext, pattern and message.');
  try { return { name: def.name, ext: def.ext, message: def.message, find: matches(new RegExp(def.pattern, 'gm')) }; } catch (e) {
    throw new ConfigError(`Rule ${def.name}: ${(e as Error).message}`);
  }
}

export const rulesFor = (config: ProjectConfig): Rule[] => [...(config.type === 'drupal' ? HOUSE_RULES : []), ...(config.rules ?? []).map(parseRule)];

export function lintText(text: string, file: string, rules: Rule[], isNew: (line: number) => boolean): CheckError[] {
  const ext = extname(file).slice(1);
  return rules.filter((r) => r.ext.includes(ext)).flatMap((r) =>
    r.find(text)
      .map((index) => text.slice(0, index + (/^\s*/.exec(text.slice(index))?.[0].length ?? 0)).split('\n').length)
      .filter(isNew)
      .map((line) => ({ file, line, rule: r.name, message: r.message })));
}

export function lintChanged(repoRoot: string, files: string[], added: AddedLines, rules: Rule[]): CheckError[] {
  return files
    .filter((f) => rules.some((r) => r.ext.includes(extname(f).slice(1))) && !/(^|\/)(dist|node_modules|vendor)\//.test(f))
    .flatMap((f) => lintText(readFileSync(resolve(repoRoot, f), 'utf8'), f, rules, (line) => added.has(f, line)));
}
