import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addedLines, changedFiles, filterToCwd } from '../../../src/canon/core/git/changes.js';
import { mainRepoRoot } from '../../../src/canon/core/git/git.js';
import { makeTempDir } from '../../support/paths.js';
import { TestProject } from '../../support/project.js';

describe('mainRepoRoot', () => {
  it('is the repository itself from any folder inside it', () => {
    const project = new TestProject();

    project.write('a/b/c.txt', '');
    expect(mainRepoRoot(join(project.repo, 'a', 'b'))).toBe(project.repo);
  });

  it('is the main repository from a linked worktree', () => {
    const project = new TestProject();
    const worktree = join(makeTempDir(), 'feature');

    project.git('worktree', 'add', '-q', '-b', 'feature', worktree);
    expect(mainRepoRoot(worktree)).toBe(project.repo);
  });

  it('is null outside a repository', () => {
    expect(mainRepoRoot(makeTempDir())).toBeNull();
  });
});

describe('changedFiles', () => {
  it('lists modified and untracked files, without deleted ones', () => {
    const project = new TestProject();

    project.write('gone.ts', 'x');
    project.commit('add a file to delete');
    project.git('checkout', '-q', '-b', 'topic');
    project.git('rm', '-q', 'gone.ts');
    project.write('README.md', 'changed\n');
    project.write('sub/new.ts', 'x');
    expect(changedFiles(project.repo).sort()).toEqual(['README.md', 'sub/new.ts']);
  });

  it('includes files committed since the branch left main', () => {
    const project = new TestProject();

    project.git('checkout', '-q', '-b', 'topic');
    project.write('committed.ts', 'x');
    project.commit('topic work');
    expect(changedFiles(project.repo)).toEqual(['committed.ts']);
  });

  it('lists names with non-English characters as they are', () => {
    const project = new TestProject();

    project.write('café.ts', 'x');
    project.commit('add');
    project.write('café.ts', 'changed');
    project.write('naïve.ts', 'x');
    expect(changedFiles(project.repo, 'HEAD').sort()).toEqual(['café.ts', 'naïve.ts']);
  });
});

describe('addedLines', () => {
  it('knows which lines of an edited file are new', () => {
    const project = new TestProject();

    project.write('list.txt', 'one\ntwo\nthree\n');
    project.commit('list');
    project.write('list.txt', 'one\nnew\nnewer\ntwo\nthree\nlast\n');

    const added = addedLines(project.repo, 'HEAD');

    expect([1, 2, 3, 4, 5, 6].filter((line) => added.has('list.txt', line))).toEqual([2, 3, 6]);
  });

  it('counts every line of an untracked file as new', () => {
    const project = new TestProject();

    project.write('fresh.txt', 'one\n');
    expect(addedLines(project.repo, 'HEAD').has('fresh.txt', 1)).toBe(true);
  });

  it('fails when the base does not exist', () => {
    const project = new TestProject();

    expect(() => addedLines(project.repo, 'no-such-commit')).toThrow('git diff against no-such-commit failed');
  });
});

describe('filterToCwd', () => {
  const files = ['app/src/a.ts', 'app/b.ts', 'other/c.ts', 'root.ts'];

  it.each(['app', './app/'])('keeps files under %s and drops the prefix', (cwd) => {
    expect(filterToCwd(files, cwd)).toEqual(['src/a.ts', 'b.ts']);
  });

  it('keeps everything for the repository root', () => {
    expect(filterToCwd(files, '.')).toEqual(files);
  });
});
