import { findPattern } from '../../../canon/checks/house_rules/rule.js';
import type { HouseRule } from '../../../canon/core/stack.js';

const TWIG_INCLUDE = /\{%-?\s*(?:include|embed)\b[\s\S]*?%\}/g;
const ENDS_WITH_ONLY = /\bonly\s*-?%\}$/;
const TWIG_TAG = /\{[{%][\s\S]*?[%}]\}/g;
const CHAINED_TERNARY = /\?[^,?[\]]*:[^,?[\]]*\?/;
const TERNARY_IN_BRACKETS = /\?[^,?:[\]]*\([^,?()]*\?/;
const QUOTED_STRING = /'[^']*'|"[^"]*"/g;
const NULL_COALESCE_OR_SHORT_TERNARY = /\?\?|\?:/g;
const RAW_FIELD_VALUE = /\{\{-?\s*[\w.]+\.field_\w+(?:\.\w+)*\.value\s*(?:\|[^}]*)?\}\}/g;
const DEPRECATED_HELPER = /\bany_has_value\b|\|\s*field(?:_value)?(?!\w)/g;
const INLINE_HANDLER = /\son(?:click|change|submit|load|key\w+|focus|blur)\s*=|<script\b/g;
const DEBUG_OUTPUT = /\b(?:dump|kint)\(/g;
const RAW_HEX_CLASS = /-\[#[0-9a-fA-F]{3,8}\]/g;

/** Hides what could look like a ternary but is not: quoted text, `??` and `?:`. */
function blankNonTernaries(tag: string): string {
  const withoutStrings = tag.replace(QUOTED_STRING, (quoted) => ' '.repeat(quoted.length));

  return withoutStrings.replace(NULL_COALESCE_OR_SHORT_TERNARY, '  ');
}

function findIncludesWithoutOnly(text: string): number[] {
  const includes = [...text.matchAll(TWIG_INCLUDE)];
  const withoutOnly = includes.filter(([tag]) => !ENDS_WITH_ONLY.test(tag));

  return withoutOnly.map((match) => match.index);
}

function hasNestedTernary(tag: string): boolean {
  const code = blankNonTernaries(tag);

  return CHAINED_TERNARY.test(code) || TERNARY_IN_BRACKETS.test(code);
}

function findNestedTernaries(text: string): number[] {
  const tags = [...text.matchAll(TWIG_TAG)];
  const nested = tags.filter(([tag]) => hasNestedTernary(tag));

  return nested.map((match) => match.index);
}

const TWIG_HOUSE_RULES: HouseRule[] = [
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
    find: findPattern(RAW_FIELD_VALUE),
  },
  {
    name: 'twig-deprecated-helper',
    ext: ['twig'],
    message: 'Deprecated helper. Use has_value_any, field_display_value or field_comparison_value.',
    find: findPattern(DEPRECATED_HELPER),
  },
  {
    name: 'twig-inline-handler',
    ext: ['twig'],
    message: 'No inline event handlers or scripts.',
    find: findPattern(INLINE_HANDLER),
  },
  {
    name: 'debug-output',
    ext: ['twig'],
    message: 'Remove debug output.',
    find: findPattern(DEBUG_OUTPUT),
  },
  {
    name: 'raw-hex-class',
    ext: ['twig', 'vue'],
    message: 'No raw hex in classes. Use a colour token.',
    find: findPattern(RAW_HEX_CLASS),
  },
];

export {
  TWIG_HOUSE_RULES,
};
