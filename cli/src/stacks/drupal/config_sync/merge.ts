import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigError } from '../../../canon/core/errors.js';

type ConfigVersions = {
  before: string | null;
  after: string | null;
  sync: string | null;
};
type MergeTexts = {
  sync: string;
  before: string;
  after: string;
};

const CONFLICT = Symbol('conflict');
const MAX_MERGE_CONFLICTS = 127;

function writeScratchFiles(texts: string[], scratchDir: string): string[] {
  return texts.map((text, index) => {
    const path = join(scratchDir, `merge-${index}`);

    writeFileSync(path, text);

    return path;
  });
}

function mergeChange({ sync, before, after }: MergeTexts, scratchDir: string): string | typeof CONFLICT {
  const paths = writeScratchFiles([sync, before, after], scratchDir);

  const merged = spawnSync('git', ['merge-file', '-p', ...paths], {
    encoding: 'utf8',
  });

  for (const path of paths) {
    rmSync(path, {
      force: true,
    });
  }

  if (merged.status === null || merged.status > MAX_MERGE_CONFLICTS) {
    throw new ConfigError(`git merge-file failed: ${merged.stderr}`);
  }

  if (merged.status === 0) {
    return merged.stdout;
  }

  return CONFLICT;
}

/** What the sync folder should hold after the run's change, leaving out drift that was there before. */
function wantedInSync({ before, after, sync }: ConfigVersions, scratchDir: string) {
  if (after === null || sync === after) {
    return after;
  }

  if (sync === null && before === null) {
    return after;
  }

  if (sync === null) {
    return CONFLICT;
  }

  return mergeChange({
    sync,
    before: before ?? '',
    after,
  }, scratchDir);
}

export {
  CONFLICT,
  wantedInSync,
  type ConfigVersions,
};
