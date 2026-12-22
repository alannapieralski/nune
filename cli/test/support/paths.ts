import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEST_ROOT = fileURLToPath(new URL('..', import.meta.url));

export const CLI_ROOT = resolve(TEST_ROOT, '..');
export const PAGE_FIXTURES = join(TEST_ROOT, 'fixtures');
export const FAKE_DRUSH = join(TEST_ROOT, 'support', 'fake_drush.mjs');

export const makeTempDir = () => realpathSync(mkdtempSync(join(tmpdir(), 'nune-')));
