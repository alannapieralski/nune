import { describe, expect, it } from 'vitest';
import { lintText, rulesFor } from '../../../src/parent/checks/house_rules/lint.js';
import type { ProjectConfig } from '../../../src/parent/core/project/config_types.js';
import { TWIG_HOUSE_RULES } from '../../../src/stacks/drupal/house_rules/twig_rules.js';
import { ConfigError } from '../../../src/parent/core/errors.js';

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

describe('project rules', () => {
  const noComments = {
    name: 'no-comments',
    ext: ['js'],
    pattern: '^\\s*//',
    message: 'No comments by default.',
  };

  it('match from the start of each line, and point at the text itself', () => {
    const config = project({
      rules: [noComments],
    });
    expect(lint('const a = 1;\n\n  // why', {
      file: 'a.js',
      config,
    })).toEqual(['no-comments:3']);
  });

  it('need every part filled in', () => {
    const config = project({
      rules: [{
        ...noComments,
        message: '',
      }],
    });
    expect(() => rulesFor(config, DRUPAL_RULES)).toThrow(new ConfigError('Each entry in rules needs name, ext, pattern and message.'));
  });

  it('need a valid pattern', () => {
    const config = project({
      rules: [{
        ...noComments,
        pattern: '(',
      }],
    });
    expect(() => rulesFor(config, DRUPAL_RULES)).toThrow(/^Rule no-comments: Invalid regular expression/);
  });
});
