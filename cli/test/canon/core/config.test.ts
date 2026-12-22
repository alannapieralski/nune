import { homedir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { matchProject } from '../../../src/canon/core/project/config.js';
import { makeTempDir } from '../../support/paths.js';

describe('matchProject', () => {
  const elsewhere = {
    name: 'elsewhere',
    roots: ['/nowhere'],
  };

  it('finds the project whose roots hold the repository', () => {
    const repo = makeTempDir();

    const project = {
      name: 'mine',
      roots: ['/also-nowhere', repo],
    };

    expect(matchProject([elsewhere, project], repo)).toBe(project);
  });

  it.each(['~', '~/'])('expands %s in roots', (root) => {
    const project = {
      name: 'home',
      roots: [root],
    };

    expect(matchProject([project], homedir())).toBe(project);
  });

  it('is null when nothing matches, or outside a repository', () => {
    expect(matchProject([elsewhere], makeTempDir())).toBeNull();
    expect(matchProject([elsewhere], null)).toBeNull();
  });
});
