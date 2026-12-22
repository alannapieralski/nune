import { guessContainer } from './container.js';
import type { StarterConfig } from '../../../parent/core/stack.js';

const PHP_EXTENSIONS = '[php, module, install, theme]';

function phpcsCommand(container: string): string {
  const command = 'vendor/bin/phpcs --standard=Drupal --report=emacs {files}';

  if (!container) {
    return command;
  }

  return `${container} ${command}`;
}

function starterConfig(root: string): StarterConfig {
  const container = guessContainer(root);

  return {
    settingLines: [`container: ${JSON.stringify(container)}   # prefix for drush and tests, "" to run on this machine`],
    checkLines: [
      'checks:',
      `  phpcs: { cmd: "${phpcsCommand(container)}", ext: ${PHP_EXTENSIONS}, newLinesOnly: true }`,
      '#   eslint: { cmd: "npx eslint --max-warnings 0 {files}", cwd: "docroot/themes/custom/<theme>/framework", ext: [js, vue], newLinesOnly: true }',
    ],
  };
}

export {
  starterConfig,
};
