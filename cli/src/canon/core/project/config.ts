import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { isRecord } from '../data/record.js';
import { ConfigError, messageOf } from '../errors.js';
import { gitTopLevel, mainRepoRoot } from '../git/git.js';
import type { Project, ProjectConfig } from './config_types.js';
import { projectsDir } from './paths.js';

const YAML_EXTENSION = /\.ya?ml$/;
const HOME_SHORTHAND = '~';
const HOME_PREFIX = '~/';

function allowsAnyCertificate(config: ProjectConfig): boolean {
  return config.ignoreHttpsErrors === true;
}

function expandTilde(path: string): string {
  if (path === HOME_SHORTHAND) {
    return homedir();
  }

  if (path.startsWith(HOME_PREFIX)) {
    return join(homedir(), path.slice(HOME_PREFIX.length));
  }

  return path;
}

function canonicalPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

function parseYamlFile(path: string): unknown {
  try {
    return parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new ConfigError(`Invalid YAML in ${path}: ${messageOf(error)}`);
  }
}

function readProjectConfig(fileName: string): ProjectConfig | null {
  const document = parseYamlFile(join(projectsDir(), fileName));

  if (!isRecord(document)) {
    return null;
  }

  const config = document as ProjectConfig;
  const name = config.name || fileName.replace(YAML_EXTENSION, '');
  let roots: string[] = [];

  if (Array.isArray(config.roots)) {
    roots = config.roots.map(String);
  }

  return {
    ...config,
    name,
    roots,
  };
}

function loadProjectConfigs(): ProjectConfig[] {
  if (!existsSync(projectsDir())) {
    return [];
  }

  const fileNames = readdirSync(projectsDir()).filter((fileName) => YAML_EXTENSION.test(fileName));
  const configs = fileNames.sort().map(readProjectConfig);

  return configs.filter((config) => config !== null);
}

function matchProject(configs: ProjectConfig[], mainRoot: string | null): ProjectConfig | null {
  if (!mainRoot) {
    return null;
  }

  const repository = canonicalPath(mainRoot);

  function isRepository(root: string): boolean {
    return canonicalPath(expandTilde(root)) === repository;
  }

  return configs.find((config) => config.roots.some(isRepository)) ?? null;
}

function resolveProject(cwd: string): Project {
  const mainRoot = mainRepoRoot(cwd);
  const config = matchProject(loadProjectConfigs(), mainRoot);

  if (!config || !mainRoot) {
    throw new ConfigError(
      `No project config matches ${mainRoot ?? cwd}. Run \`nune init\` in the repository, then edit ${projectsDir()}/<name>.yml.`,
    );
  }

  return {
    config,
    repoRoot: gitTopLevel(cwd) ?? mainRoot,
  };
}

export {
  allowsAnyCertificate,
  matchProject,
  resolveProject,
};
