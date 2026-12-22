import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename } from 'node:path';
import type { Stack } from '../stack.js';
import { ConfigError } from '../errors.js';
import { gitTopLevel, mainRepoRoot } from '../git/git.js';
import { renderConfig } from './config_template.js';
import { detectChecks, guessJavaScriptType } from './detect.js';
import { projectFile, projectsDir } from './paths.js';

type Roots = {
  mainRoot: string;
  topLevel: string;
};
type InitRequest = {
  cwd: string;
  requestedName?: string;
  canOverwrite: boolean;
  stack: Stack;
};

const UNSAFE_NAME_CHARACTERS = /[^A-Za-z0-9._-]/g;

function abbreviateHome(path: string): string {
  if (!path.startsWith(`${homedir()}/`)) {
    return path;
  }

  return `~${path.slice(homedir().length)}`;
}

function findRoots(cwd: string): Roots {
  const mainRoot = mainRepoRoot(cwd);
  const topLevel = gitTopLevel(cwd);

  if (!mainRoot || !topLevel) {
    throw new ConfigError('Not inside a git repository. Run `nune init` from the repository you want to set up.');
  }

  return {
    mainRoot,
    topLevel,
  };
}

function detectType(root: string, stack: Stack) {
  if (stack.matches(root)) {
    return {
      type: stack.type,
      stackLines: stack.starterConfig(root),
    };
  }

  return {
    type: guessJavaScriptType(root),
  };
}

function writeStarterConfig({ cwd, requestedName, canOverwrite, stack }: InitRequest) {
  const { mainRoot, topLevel } = findRoots(cwd);
  const name = (requestedName ?? basename(mainRoot)).replace(UNSAFE_NAME_CHARACTERS, '-');
  const file = projectFile(name);

  if (existsSync(file) && !canOverwrite) {
    throw new ConfigError(`${file} already exists. Use --force to overwrite.`);
  }

  const { type, stackLines } = detectType(topLevel, stack);
  const checks = detectChecks(topLevel);

  const content = renderConfig({
    file,
    name,
    root: abbreviateHome(mainRoot),
    type,
    checks,
    stackLines,
  });

  mkdirSync(projectsDir(), {
    recursive: true,
  });

  writeFileSync(file, content);

  return {
    file,
    name,
    type,
  };
}

export {
  writeStarterConfig,
};
