import { describe, expect, it } from 'vitest';
import { lintText, rulesFor } from '../../../src/parent/checks/house_rules/lint.js';
import type { ProjectConfig } from '../../../src/parent/core/project/config_types.js';
import { TWIG_HOUSE_RULES } from '../../../src/stacks/drupal/house_rules/twig_rules.js';

function project(config: Partial<ProjectConfig>): ProjectConfig {
  return {
    name: 'demo',
    roots: [],
    ...config,
  };
}

const DRUPAL_RULES = {
  type: 'drupal',
  houseRules: TWIG_HOUSE_RULES,
};

function everyLine() {
  return true;
}

function lint(text: string, {
  file = 'a.html.twig', config = project({
    type: 'drupal',
  }), isNew = everyLine as (line: number) => boolean,
} = {}) {
  return lintText(text, file, rulesFor(config, DRUPAL_RULES), isNew).map((error) => `${error.rule}:${error.line}`);
}

describe('house rules', () => {
  it.each([
    ["{% include 'a.twig' with {\n  a: 1,\n} %}", 'twig-include-only:1'],
    ["{% set a = x ? 'b' : y ? 'c' : 'd' %}", 'twig-nested-ternary:1'],
    ["{% set a = x ? (y ? 'c' : 'd') : 'e' %}", 'twig-nested-ternary:1'],
    ['\n{{ node.field_date.value }}', 'twig-raw-field-value:2'],
    ['{% if any_has_value([a]) %}', 'twig-deprecated-helper:1'],
    ['{{ content.field_a|field_value }}', 'twig-deprecated-helper:1'],
    ['<button onclick="go()">', 'twig-inline-handler:1'],
    ['<script src="/a.js"></script>', 'twig-inline-handler:1'],
    ['{{ dump(node) }}', 'debug-output:1'],
    ['<p class="text-[#ff0000]">', 'raw-hex-class:1'],
  ])('flags %s', (text, expected) => {
    expect(lint(text)).toEqual([expected]);
  });

  it.each([
    "{% include 'a.twig' with { a: 1 } only %}",
    "{% set classes = [a ? 'x', b ? 'y' : 'z', c ? 'w'] %}",
    "{% set a = b ?? c ? 'x' : 'y' %}",
    '{{ content.field_date }}{% if node.field_date.value %}{% endif %}',
    '{{ content.field_a|field_display_value }}',
  ])('accepts %s', (text) => {
    expect(lint(text)).toEqual([]);
  });

  it('only apply to new lines', () => {
    expect(lint('{{ dump(a) }}\n{{ dump(b) }}', {
      isNew: (line) => line === 2,
    })).toEqual(['debug-output:2']);
  });

  it('only apply to the file types they name', () => {
    expect(lint('<p class="text-[#ff0000]" onclick="go()">', {
      file: 'a.vue',
    })).toEqual(['raw-hex-class:1']);
  });

  it('only apply to Drupal projects', () => {
    expect(lint('{{ dump(a) }}', {
      config: project({
        type: 'vue-app',
      }),
    })).toEqual([]);
  });
});
