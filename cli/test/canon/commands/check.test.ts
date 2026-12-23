import { describe, expect, it } from 'vitest';
import { TestProject } from '../../support/project.js';

const listFiles = {
  cmd: 'ls {files}',
  cwd: 'app',
};

describe('nune check', () => {
  it('names what is wrong in the project config', async () => {
    const project = new TestProject();

    project.writeHome('projects/demo.yml', `name: demo\nroots: ['${project.repo}']\nchecks: { lint: { ext: [js] } }\n`);

    const { exitCode, report } = await project.nune('check');

    expect(exitCode).toBe(2);
    expect(report.summary).toContain('checks.lint.cmd');
  });

  it('accepts empty nested settings, and numbers where text is meant', async () => {
    const project = new TestProject();

    project.writeHome('projects/demo.yml', `name: demo\nroots: ['${project.repo}']\nchecks: { ok: { cmd: 'true', timeout: } }\nwidths: { full: }\nignoreErrors: [404]\n`);

    expect((await project.nune('check')).exitCode).toBe(0);
  });

  it('accepts settings left empty, and ignores another project that is broken', async () => {
    const project = new TestProject();

    project.writeHome('projects/demo.yml', `name: demo\nroots: ['${project.repo}']\nchecks: { ok: { cmd: 'true' } }\npages:\nmask:\n`);
    project.writeHome('projects/other.yml', 'name: other\nroots: [/nowhere]\nchecks: nonsense\n');

    expect((await project.nune('check')).exitCode).toBe(0);
  });

  it('passes when every check passes', async () => {
    const { exitCode, report } = await new TestProject({
      checks: {
        lint: {
          cmd: 'echo fine',
        },
        build: {
          cmd: 'true',
        },
      },
    }).nune('check');

    expect(exitCode).toBe(0);
    expect(report.summary).toBe('2 checks passed.');

    expect(report.results[0]).toMatchObject({
      name: 'lint',
      ok: true,
      exitCode: 0,
      output: 'fine',
      errors: [],
    });
  });

  it('fails with the errors it can read', async () => {
    const checks = {
      types: {
        cmd: "echo 'src/a.ts(2,3): error TS1005: oops'; exit 3",
      },
      build: {
        cmd: 'true',
      },
    };

    const { exitCode, report } = await new TestProject({
      checks,
    }).nune('check');

    expect(exitCode).toBe(1);
    expect(report.summary).toBe('1 of 2 checks failed: types.');

    expect(report.results[0]).toMatchObject({
      ok: false,
      exitCode: 3,
      errors: [{
        file: 'src/a.ts',
        line: 2,
        rule: 'TS1005',
        message: 'oops',
      }],
    });
  });

  it('stops a check that runs over its time, with everything it started', async () => {
    const { exitCode, report } = await new TestProject({
      checks: {
        slow: {
          cmd: 'echo begun; sleep 30 | cat',
          timeout: 1,
        },
      },
    }).nune('check');

    expect(exitCode).toBe(1);

    expect(report.results[0]).toMatchObject({
      ok: false,
      exitCode: null,
      output: 'begun\n[timed out after 1s]',
    });
  });

  it('keeps the end of very long output', async () => {
    const cmd = 'node -e \'process.stdout.write("x\\n".repeat(300000) + "the end")\'';

    expect((await new TestProject({
      checks: {
        noisy: {
          cmd,
        },
      },
    }).nune('check')).report.results[0].output).toMatch(/x\nthe end$/);
  });

  it('says when nothing is configured', async () => {
    expect((await new TestProject({}).nune('check')).report).toMatchObject({
      ok: true,
      summary: 'Nothing was checked: no checks are configured.',
      results: [],
    });
  });

  it('runs only the checks it is asked for', async () => {
    const project = new TestProject({
      checks: {
        a: {
          cmd: 'true',
        },
        b: {
          cmd: 'true',
        },
        c: {
          cmd: 'true',
        },
      },
    });

    const { report } = await project.nune('check', '--only', 'a, c');

    expect(report.results.map((check: {
      name: string;
    }) => check.name)).toEqual(['a', 'c']);
  });

  it('refuses a check that does not exist', async () => {
    const { exitCode, report } = await new TestProject({
      checks: {
        a: {
          cmd: 'true',
        },
      },
    }).nune('check', '--only', 'nope');

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('Unknown check "nope". Configured: a.');
  });

  it('runs on everything without --changed', async () => {
    const project = new TestProject({
      checks: {
        list: listFiles,
      },
    });

    project.write('app/a.txt', '');
    project.write('app/b.txt', '');
    project.commit('app');
    expect((await project.nune('check')).report.results[0].output).toBe('a.txt\nb.txt');
  });

  it('refuses to check the house rules without --changed, rather than passing', async () => {
    const project = new TestProject({
      type: 'drupal',
    });

    const { exitCode, report } = await project.nune('check', '--only', 'house-rules');

    expect(exitCode).toBe(2);
    expect(report.summary).toBe('house-rules only checks new lines. Run `nune check --changed --only house-rules`.');
  });

  it('keeps --changed in the command it suggests rerunning', async () => {
    const project = new TestProject({
      checks: {
        broken: {
          cmd: 'false',
        },
      },
    });

    const { report } = await project.nune('check', '--changed');

    expect(report.next).toBe('Fix broken, then rerun `nune check --changed --only broken`.');
  });
});

describe('nune check --changed', () => {
  it('passes only changed files under the folder of the check', async () => {
    const project = new TestProject({
      checks: {
        list: listFiles,
      },
    });

    project.write('app/old.txt', '');
    project.commit('app');
    project.write("app/it's new.txt", '');
    project.write('elsewhere.txt', '');
    expect((await project.nune('check', '--changed')).report.results[0].output).toBe("it's new.txt");
  });

  it('skips a check when no changed file is relevant', async () => {
    const project = new TestProject({
      checks: {
        lint: {
          cmd: 'echo fine',
        },
        list: {
          ...listFiles,
          ext: ['js'],
        },
      },
    });

    project.write('app/style.css', '');

    const { exitCode, report } = await project.nune('check', '--changed');

    expect(exitCode).toBe(0);

    expect(report.summary).toBe('1 of 2 checks passed. Skipped, no changed files: list.');

    expect(report.results.at(-1)).toMatchObject({
      ok: true,
      skipped: true,
      output: 'skipped: no relevant changed files',
    });

    expect((await project.nune('check', '--changed', '--only', 'list')).report.summary).toBe('Nothing was checked: no changed files for list.');
  });

  it('never passes secret or excluded files to a check', async () => {
    const project = new TestProject({
      checks: {
        list: {
          cmd: 'ls -a {files}',
        },
      },
      exclude: ['recipes/'],
    });

    project.write('.env', 'KEY=1');
    project.write('dump.sql', '');
    project.write('recipes/a.txt', '');
    project.write('mine.txt', '');
    expect((await project.nune('check', '--changed')).report.results[0].output).toBe('mine.txt');
  });

  it('excludes a folder or file by its whole name, not by how it starts', async () => {
    const project = new TestProject({
      checks: {
        list: {
          cmd: 'ls {files}',
        },
      },
      exclude: ['dist', 'notes.txt'],
    });

    project.write('dist/a.txt', '');
    project.write('distribution/b.txt', '');
    project.write('notes.txt', '');

    expect((await project.nune('check', '--changed')).report.results[0].output).toBe('distribution/b.txt');
  });

  it('fails a test file that breaks, though the error has no line number', async () => {
    const project = new TestProject({
      checks: {
        test: {
          cmd: "echo ' FAIL  a.test.js > adds up'; exit 1",
          newLinesOnly: true,
        },
      },
    });

    project.write('a.test.js', 'one\n');
    project.commit('add the test');
    project.write('a.test.js', 'one\ntwo\n');

    const { exitCode } = await project.nune('check', '--changed');

    expect(exitCode).toBe(1);
  });

  it('passes when the only problem is that eslint ignores a changed file', async () => {
    const project = new TestProject({
      checks: {
        lint: {
          cmd: "printf '/repo/a.test.js\\n  0:0  warning  File ignored because of a matching ignore pattern\\n'; exit 1",
          newLinesOnly: true,
        },
      },
    });

    project.write('a.test.js', 'one\n');

    expect((await project.nune('check', '--changed')).exitCode).toBe(0);
  });

  describe('with old problems in the same file', () => {
    function projectWithOldProblem(cmd: string) {
      const project = new TestProject({
        checks: {
          sniff: {
            cmd,
            ext: ['php'],
            newLinesOnly: true,
          },
        },
      });

      project.write('src/a.php', 'old\n');
      project.commit('old code');
      project.write('src/a.php', 'old\nnew\n');

      return project;
    }

    it('fails only for problems on new lines', async () => {
      const project = projectWithOldProblem("printf '/container/src/a.php:1:1: error - old\\n/container/src/a.php:2:1: error - new\\n'; exit 1");
      const { exitCode, report } = await project.nune('check', '--changed');

      expect(exitCode).toBe(1);

      expect(report.results[0]).toMatchObject({
        output: '1 on new lines, 1 already there',
        errors: [{
          file: 'src/a.php',
          line: 2,
          message: 'new',
        }],
      });
    });

    it('passes when every problem was already there', async () => {
      const project = projectWithOldProblem("echo 'src/a.php:1:1: error - old'; exit 1");
      const { exitCode, report } = await project.nune('check', '--changed');

      expect(exitCode).toBe(0);

      expect(report.results[0]).toMatchObject({
        ok: true,
        exitCode: 1,
        output: '0 on new lines, 1 already there',
      });
    });

    it('fails when the output holds no error it can read', async () => {
      const { exitCode, report } = await projectWithOldProblem('echo crashed; exit 255').nune('check', '--changed');

      expect(exitCode).toBe(1);

      expect(report.results[0]).toMatchObject({
        exitCode: 255,
        output: 'crashed',
      });
    });
  });

  describe('house rules', () => {
    const debugFile = '{{ dump(a) }}\n';

    it('apply to new lines of a Drupal project', async () => {
      const project = new TestProject({
        type: 'drupal',
      });

      project.write('src/a.twig', debugFile);
      project.commit('old code');
      project.write('src/a.twig', `${debugFile}{{ dump(b) }}\n`);
      project.write('vendor/b.twig', debugFile);

      const { exitCode, report } = await project.nune('check', '--changed');

      expect(exitCode).toBe(1);

      expect(report.results).toMatchObject([{
        name: 'house-rules',
        ok: false,
        output: '1 new lines break house rules',
        errors: [{
          file: 'src/a.twig',
          line: 2,
        }],
      }]);
    });

    it('pass when the new lines are clean', async () => {
      const { report } = await new TestProject({
        type: 'drupal',
      }).nune('check', '--changed', '--only', 'house-rules');

      expect(report.results).toMatchObject([{
        name: 'house-rules',
        ok: true,
        output: 'new lines are clean',
      }]);
    });

    it('do not run without --changed, or when only another check is asked for', async () => {
      const project = new TestProject({
        type: 'drupal',
        checks: {
          a: {
            cmd: 'true',
          },
        },
      });

      project.write('a.twig', debugFile);
      expect((await project.nune('check')).exitCode).toBe(0);
      expect((await project.nune('check', '--changed', '--only', 'a')).exitCode).toBe(0);
    });
  });
});
