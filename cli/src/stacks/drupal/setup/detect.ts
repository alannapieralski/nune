import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readTextOrNull } from '../../../parent/core/data/files.js';

const DRUPAL_MENTION = /drupal/i;

function isDrupal(root: string): boolean {
  const hasDrupalFolder = existsSync(join(root, 'docroot')) || existsSync(join(root, 'web', 'core'));

  if (hasDrupalFolder) {
    return true;
  }

  const composerFile = readTextOrNull(join(root, 'composer.json')) ?? '';

  return DRUPAL_MENTION.test(composerFile);
}

export {
  isDrupal,
};
