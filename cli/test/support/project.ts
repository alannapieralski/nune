import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { stringify } from 'yaml';
import type { DrupalConfig } from '../../src/stacks/drupal/config_types.js';
import { CLI_ROOT, makeTempDir } from './paths.js';

type NuneRun = {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  report: any;
};

const PROJECT_NAME = 'demo';

function runCli(args: string[], cwd: string, env: Record<string, string>): Promise<NuneRun> {
  return new Promise((done) => {
    const child = spawn('node', [join(CLI_ROOT, 'dist/nune.js'), ...args], {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        ...env,
      },
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    child.on('close', (exitCode) => done({
      exitCode,
      stdout,
      stderr,
      report: parseReport(stdout),
    }));
  });
}

function parseReport(stdout: string): NuneRun['report'] {
  try {
    return JSON.parse(stdout);
  } catch {
    return null;
  }
}

function writeFileIn(root: string, path: string, content: string): string {
  const file = join(root, path);

  mkdirSync(dirname(file), {
    recursive: true,
  });

  writeFileSync(file, content);

  return file;
}

class TestProject {
  readonly repo = makeTempDir();
  readonly home = makeTempDir();

  constructor(config?: Partial<DrupalConfig>) {
    this.git('init', '-q', '-b', 'main');
    this.git('config', 'user.email', 'test@example.com');
    this.git('config', 'user.name', 'Test');
    this.write('README.md', 'hello\n');
    this.commit('first');

    if (config) {
      this.configure(config);
    }
  }

  nune = (...args: string[]) => runCli(args, this.repo, {
    NUNE_HOME: this.home,
  });

  nuneFrom = (cwd: string, ...args: string[]) => runCli(args, cwd, {
    NUNE_HOME: this.home,
  });

  git(...args: string[]): string {
    return execFileSync('git', args, {
      cwd: this.repo,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  }

  commit(message: string): void {
    this.git('add', '.');
    this.git('commit', '-q', '-m', message);
  }

  configure(config: Partial<DrupalConfig>): void {
    this.writeHome(`projects/${PROJECT_NAME}.yml`, stringify({
      name: PROJECT_NAME,
      roots: [this.repo],
      ...config,
    }));
  }

  write = (path: string, content: string) => writeFileIn(this.repo, path, content);

  read = (path: string) => readFileSync(join(this.repo, path), 'utf8');

  has = (path: string) => existsSync(join(this.repo, path));

  writeHome = (path: string, content: string) => writeFileIn(this.home, path, content);

  readHome = (path: string) => readFileSync(join(this.home, path), 'utf8');

  runDir = (ticket: string) => `${join(this.home, 'runs', PROJECT_NAME, ticket)}/`;

  writeRun = (ticket: string, path: string, content: string) => writeFileIn(this.runDir(ticket), path, content);
}

export {
  type NuneRun,
  PROJECT_NAME,
  TestProject,
};
