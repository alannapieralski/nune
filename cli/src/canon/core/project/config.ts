import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { isRecord } from '../data/record.js';
import { ConfigError, messageOf } from '../errors.js';
import { gitTopLevel, mainRepoRoot } from '../git/git.js';
import { projectConfigSchema } from './config_schema.js';
import type { Project, ProjectConfig } from './config_types.js';
import { projectsDir } from './paths.js';

type ProjectCandidate = {
  fileName: string;
  settings: Record<string, unknown>;
  name: string;
  roots: string[];
};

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

/** Reads enough of a config to match it to a repository. The rest is checked once it matches. */
function readProjectConfig(fileName: string): ProjectCandidate | null {
  const document = parseYamlFile(join(projectsDir(), fileName));

  if (!isRecord(document)) {
    return null;
  }

  const name = String(document.name || fileName.replace(YAML_EXTENSION, ''));
  let roots: string[] = [];

  if (Array.isArray(document.roots)) {
    roots = document.roots.map(String);
  }

  return {
    fileName,
    settings: document,
    name,
    roots,
  };
}

function validateConfig({ fileName, settings, name, roots }: ProjectCandidate): ProjectConfig {
  const parsed = projectConfigSchema.safeParse({
    ...settings,
    name,
    roots,
  });

  if (parsed.success) {
    return parsed.data;
  }

  const path = join(projectsDir(), fileName);

  throw new ConfigError(`Invalid config in ${path}:\n${z.prettifyError(parsed.error)}`);
}

function loadProjectConfigs(): ProjectCandidate[] {
  if (!existsSync(projectsDir())) {
    return [];
  }

  const fileNames = readdirSync(projectsDir()).filter((fileName) => YAML_EXTENSION.test(fileName));
  const configs = fileNames.sort().map(readProjectConfig);

  return configs.filter((config) => config !== null);
}

function matchProject<Candidate extends {
  roots: string[];
}>(configs: Candidate[], mainRoot: string | null): Candidate | null {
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
  const candidate = matchProject(loadProjectConfigs(), mainRoot);

  if (!candidate || !mainRoot) {
    throw new ConfigError(
      `No project config matches ${mainRoot ?? cwd}. Run \`nune init\` in the repository, then edit ${projectsDir()}/<name>.yml.`,
    );
  }

  return {
    config: validateConfig(candidate),
    repoRoot: gitTopLevel(cwd) ?? mainRoot,
  };
}

export {
  allowsAnyCertificate,
  matchProject,
  resolveProject,
};
