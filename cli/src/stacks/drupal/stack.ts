import { createPageCommand, PAGE_ARGUMENTS, PAGE_FLAGS_WITH_VALUE } from '../../shared/web/commands/page.js';
import type { Stack } from '../../canon/core/stack.js';
import type { WebSite } from '../../shared/web/web_site.js';
import { config } from './commands/config.js';
import { drush } from './commands/drush.js';
import { env } from './commands/env.js';
import { seed } from './commands/seed.js';
import { unseed } from './commands/unseed.js';
import { createLoginLink } from './drush/login_link.js';
import { fixtureUrl, removeFixtures } from './fixtures/fixtures.js';
import { TWIG_HOUSE_RULES } from './house_rules/twig_rules.js';
import { isDrupal } from './setup/detect.js';
import { starterConfig } from './setup/starter_config.js';

const DRUPAL_SESSION_COOKIE = /^S?SESS/;

const DRUPAL_SITE: WebSite = {
  createLoginLink,
  sessionCookie: DRUPAL_SESSION_COOKIE,
  fixtureUrl,
};

const drupalStack: Stack = {
  type: 'drupal',
  commands: {
    page: createPageCommand(DRUPAL_SITE),
    env,
    seed,
    unseed,
    config,
    drush,
  },
  usage: [PAGE_ARGUMENTS, 'env [--fix]', 'seed [file]', 'unseed', 'config [--baseline | --write]', 'drush <args>'],
  passthroughCommands: ['drush'],
  flagsWithValue: PAGE_FLAGS_WITH_VALUE,
  houseRules: TWIG_HOUSE_RULES,
  removeFixtures,
  matches: isDrupal,
  starterConfig,
};

export {
  drupalStack,
};
