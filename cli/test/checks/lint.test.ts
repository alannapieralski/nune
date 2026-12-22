import { describe, expect, it } from 'vitest';
import { lintText, rulesFor } from '../../src/checks/lint.js';
import type { ProjectConfig } from '../../src/core/config.js';
import { ConfigError } from '../../src/core/errors.js';

const project = (config: Partial<ProjectConfig>): ProjectConfig => ({ name: 'demo', roots: [], ...config });
const everyLine = () => true;

function lint(text: string, { file = 'a.html.twig', config = project({ type: 'drupal' }), isNew = everyLine as (line: number) => boolean } = {}) {
  return lintText(text, file, rulesFor(config), isNew).map((error) => `${error.rule}:${error.line}`);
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
    expect(lint('{{ dump(a) }}\n{{ dump(b) }}', { isNew: (line) => line === 2 })).toEqual(['debug-output:2']);
  });

  it('only apply to the file types they name', () => {
    expect(lint('<p class="text-[#ff0000]" onclick="go()">', { file: 'a.vue' })).toEqual(['raw-hex-class:1']);
  });

  it('only apply to Drupal projects', () => {
    expect(lint('{{ dump(a) }}', { config: project({ type: 'vue-app' }) })).toEqual([]);
  });
});

describe('project rules', () => {
  const noComments = { name: 'no-comments', ext: ['js'], pattern: '^\\s*//', message: 'No comments by default.' };

  it('match from the start of each line, and point at the text itself', () => {
    const config = project({ rules: [noComments] });
    expect(lint('const a = 1;\n\n  // why', { file: 'a.js', config })).toEqual(['no-comments:3']);
  });

  it('need every part filled in', () => {
    const config = project({ rules: [{ ...noComments, message: '' }] });
    expect(() => rulesFor(config)).toThrow(new ConfigError('Each entry in rules needs name, ext, pattern and message.'));
  });

  it('need a valid pattern', () => {
    const config = project({ rules: [{ ...noComments, pattern: '(' }] });
    expect(() => rulesFor(config)).toThrow(/^Rule no-comments: Invalid regular expression/);
  });
});
