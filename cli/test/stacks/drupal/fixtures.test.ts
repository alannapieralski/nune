import { describe, expect, it } from 'vitest';
import { parseFixtures } from '../../../src/stacks/drupal/fixtures/parse.js';

describe('parseFixtures', () => {
  it('reads each fixture, in order', () => {
    const text = `
slice: { type: paragraph, bundle: slice_text, fields: { field_title: A slice } }
editor: { type: user, fields: { name: editor } }
`;

    expect(parseFixtures(text)).toEqual([
      {
        name: 'slice',
        type: 'paragraph',
        bundle: 'slice_text',
        fields: {
          field_title: 'A slice',
        },
      },
      {
        name: 'editor',
        type: 'user',
        bundle: undefined,
        fields: {
          name: 'editor',
        },
      },
    ]);
  });

  it.each(['- type: node', 'just text', ''])('refuses "%s", which is not a map', (text) => {
    expect(() => parseFixtures(text)).toThrow('A fixture file is a map of name to { type, bundle, fields }.');
  });

  it.each(['a: { type: node }', 'a: { fields: {} }', 'a: { type: node, fields: null }', 'a:'])('refuses "%s", which lacks type or fields', (text) => {
    expect(() => parseFixtures(text)).toThrow('Fixture "a" needs type and fields.');
  });

  it('refuses a name that could not be used after @', () => {
    expect(() => parseFixtures('a b: { type: node, fields: {} }')).toThrow('Fixture name "a b" can only use letters, digits, _ and -.');
  });
});
