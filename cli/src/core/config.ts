import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { ConfigError, messageOf } from './errors.js';
import { gitTopLevel, mainRepoRoot } from './git.js';
import { projectsDir } from './paths.js';
import { isRecord } from './record.js';

export type CheckDefinition = { cmd: string; cwd?: string; timeout?: number; ext?: string[]; newLinesOnly?: boolean };
export type RuleDefinition = { name: string; ext: string[]; pattern: string; message: string };
export type ProjectConfig = {
  name: string;
  roots: string[];
  type?: string;
  baseUrl?: string;
  ignoreHttpsErrors?: boolean;
  browserPath?: string;
  checks?: Record<string, CheckDefinition>;
  widths?: { default?: number[]; full?: number[] };
  pages?: Record<string, string>;
  components?: Record<string, string[]>;
  mask?: string[];
  tolerance?: number;
  ignoreErrors?: string[];
  container?: string;
  configSync?: string;
  rules?: RuleDefinition[];
  exclude?: string[];
};

/** A project config and the checkout to run things in, which may be a worktree. */
export type Project = { config: ProjectConfig; repoRoot: string };

const YAML_EXTENSION = /\.ya?ml$/;

function expandTilde(path: string): string {
  if (path === '~') return homedir();
  if (path.startsWith('~/')) return join(homedir(), path.slice(2));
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
  if (!isRecord(document)) return null;
  const config = document as ProjectConfig;
  return {
    ...config,
    name: config.name || fileName.replace(YAML_EXTENSION, ''),
    roots: Array.isArray(config.roots) ? config.roots.map(String) : [],
  };
}

function loadProjectConfigs(): ProjectConfig[] {
  if (!existsSync(projectsDir())) return [];
  return readdirSync(projectsDir())
    .filter((fileName) => YAML_EXTENSION.test(fileName))
    .sort()
    .map(readProjectConfig)
    .filter((config) => config !== null);
}

export function matchProject(configs: ProjectConfig[], mainRoot: string | null): ProjectConfig | null {
  if (!mainRoot) return null;
  const repository = canonicalPath(mainRoot);
  const isRepository = (root: string) => canonicalPath(expandTilde(root)) === repository;
  return configs.find((config) => config.roots.some(isRepository)) ?? null;
}

export function resolveProject(cwd: string): Project {
  const mainRoot = mainRepoRoot(cwd);
  const config = matchProject(loadProjectConfigs(), mainRoot);
  if (!config || !mainRoot) {
    throw new ConfigError(
      `No project config matches ${mainRoot ?? cwd}. Run \`nune init\` in the repository, then edit ${projectsDir()}/<name>.yml.`,
    );
  }
  return { config, repoRoot: gitTopLevel(cwd) ?? mainRoot };
}
