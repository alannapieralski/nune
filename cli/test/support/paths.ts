import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEST_ROOT = fileURLToPath(new URL('..', import.meta.url));

const CLI_ROOT = resolve(TEST_ROOT, '..');

const PAGE_FIXTURES = join(TEST_ROOT, 'fixtures');

const FAKE_DRUSH = join(TEST_ROOT, 'support', 'fake_drush.mjs');

function makeTempDir() {
  return realpathSync(mkdtempSync(join(tmpdir(), 'nune-')));
}

export {
  CLI_ROOT,
  PAGE_FIXTURES,
  FAKE_DRUSH,
  makeTempDir,
};
