import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { syncChangedConfig } from '../../../src/stacks/drupal/config_sync/compare.js';
import { makeTempDir } from '../../support/paths.js';

type Versions = {
  before?: string;
  after?: string;
  sync?: string;
};

const TWELVE_LINES = Array.from({
  length: 12,
}, (_, index) => `key${index}: value`);

function withLines(changes: Record<number, string>) {
  return `${TWELVE_LINES.map((line, index) => changes[index] ?? line).join('\n')}\n`;
}

function configItem(versions: Versions) {
  const root = makeTempDir();

  for (const folder of ['before', 'after', 'sync'] as const) {
    mkdirSync(join(root, folder));

    const content = versions[folder];

    if (content !== undefined) {
      writeFileSync(join(root, folder, 'x.yml'), content);
    }
  }

  const syncFile = join(root, 'sync', 'x.yml');

  function compare(write: boolean) {
    return syncChangedConfig({
      before: join(root, 'before'),
      after: join(root, 'after'),
      syncDir: join(root, 'sync'),
      shouldWrite: write,
    });
  }

  function synced(): string | null {
    if (!existsSync(syncFile)) {
      return null;
    }

    return readFileSync(syncFile, 'utf8');
  }

  return {
    compare: () => compare(false),
    write: () => compare(true),
    synced,
  };
}

describe('syncChangedConfig', () => {
  it('ignores drift that was there before the run', () => {
    const drift = withLines({
      1: 'drift: 1',
    });

    expect(configItem({
      before: drift,
      after: drift,
      sync: withLines({}),
    }).compare()).toEqual([]);
  });

  it('writes only the change made by the run, leaving drift out', () => {
    const item = configItem({
      before: withLines({
        1: 'drift: 1',
      }),
      after: withLines({
        1: 'drift: 1',
        9: 'mine: 1',
      }),
      sync: withLines({}),
    });

    expect(item.compare()).toEqual([{
      name: 'x',
      ok: false,
      change: 'changed',
      state: 'not exported',
    }]);

    expect(item.write()).toEqual([{
      name: 'x',
      ok: true,
      change: 'changed',
      state: 'written',
    }]);

    expect(item.synced()).toBe(withLines({
      9: 'mine: 1',
    }));

    expect(item.compare()).toEqual([{
      name: 'x',
      ok: true,
      change: 'changed',
      state: 'in sync folder',
    }]);
  });

  it('reports a conflict and leaves the file alone', () => {
    const item = configItem({
      before: withLines({
        5: 'drift: 1',
      }),
      after: withLines({
        5: 'mine: 1',
      }),
      sync: withLines({}),
    });

    expect(item.write()).toEqual([{
      name: 'x',
      ok: false,
      change: 'changed',
      state: 'conflict',
    }]);

    expect(item.synced()).toBe(withLines({}));
  });

  it('reports a conflict when a changed item is missing from the sync folder', () => {
    const item = configItem({
      before: 'a: 1\n',
      after: 'a: 2\n',
    });

    expect(item.write()).toEqual([{
      name: 'x',
      ok: false,
      change: 'changed',
      state: 'conflict',
    }]);

    expect(item.synced()).toBeNull();
  });

  it('adds a new item', () => {
    const item = configItem({
      after: 'a: 1\n',
    });

    expect(item.write()).toEqual([{
      name: 'x',
      ok: true,
      change: 'added',
      state: 'written',
    }]);

    expect(item.synced()).toBe('a: 1\n');
  });

  it('accepts a new item that is already in the sync folder', () => {
    expect(configItem({
      after: 'a: 1\n',
      sync: 'a: 1\n',
    }).compare()).toEqual([{
      name: 'x',
      ok: true,
      change: 'added',
      state: 'in sync folder',
    }]);
  });

  it('deletes a removed item', () => {
    const item = configItem({
      before: 'a: 1\n',
      sync: 'a: 1\n',
    });

    expect(item.compare()).toEqual([{
      name: 'x',
      ok: false,
      change: 'deleted',
      state: 'not exported',
    }]);

    expect(item.write()).toEqual([{
      name: 'x',
      ok: true,
      change: 'deleted',
      state: 'written',
    }]);

    expect(item.synced()).toBeNull();
  });

  it('accepts a removed item that is already gone from the sync folder', () => {
    expect(configItem({
      before: 'a: 1\n',
    }).compare()).toEqual([{
      name: 'x',
      ok: true,
      change: 'deleted',
      state: 'in sync folder',
    }]);
  });
});
