import { describe, expect, it } from 'vitest';
import { assertSafeDrush } from '../../../src/stacks/drupal/drush/drush.js';
import { GuardrailError } from '../../../src/canon/core/errors.js';

describe('assertSafeDrush', () => {
  it.each([
    [['sql:drop']], [['-y', 'sql-drop']], [['sql:dump']], [['sql:sync', '@a', '@b']], [['site:install']], [['core:rsync']], [['@prod', 'status']],
    [['sql:create']], [['sql-create']], [['sin']],
    [['sql:cli']], [['sqlc']], [['sql-cli']], [['sql:query', 'DROP TABLE node']], [['sqlq', 'DROP TABLE node']], [['sql-query', 'x']],
    [['sql:q', 'DROP TABLE node']], [['SQL:QUERY', 'x']], [['sq:dr']], [['sql:dr', '-y']], [['site:in']],
  ])('refuses %j', (args) => {
    expect(() => assertSafeDrush(args)).toThrow(GuardrailError);
  });

  it.each([[['config:status', '--format=json']], [['user:create', 'editor', '--mail=editor@example.com']], [['sql:connect']], [['search-api:status']], [['state:get', 's']]])('allows %j', (args) => {
    expect(() => assertSafeDrush(args)).not.toThrow();
  });
});
