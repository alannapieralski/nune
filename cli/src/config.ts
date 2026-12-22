import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { gitTopLevel, mainRepoRoot } from './git.js';

export interface CheckDef { cmd: string; cwd?: string; timeout?: number; ext?: string[]; newLinesOnly?: boolean }
export interface RuleDef { name: string; ext: string[]; pattern: string; message: string }
export interface ProjectConfig {
  name: string;
  roots: string[];
  type?: string;
  baseUrl?: string;
  ignoreHttpsErrors?: boolean;
  browserPath?: string;
  checks?: Record<string, CheckDef>;
  widths?: { default?: number[]; full?: number[] };
  pages?: Record<string, string>;
  components?: Record<string, string[]>;
  mask?: string[];
  tolerance?: number;
  ignoreErrors?: string[];
  container?: string;
  configSync?: string;
  rules?: RuleDef[];
  exclude?: string[];
}

export class ConfigError extends Error {}

export const nuneHome = () => process.env.NUNE_HOME || join(homedir(), '.nune');

export function expandTilde(p: string): string {
  if (p === '~') return homedir();
  if (p.startsWith('~/')) return join(homedir(), p.slice(2));
  return p;
}

const real = (p: string) => {
  try { return realpathSync(p); } catch { return resolve(p); }
};

export function loadProjects(): ProjectConfig[] {
  const dir = join(nuneHome(), 'projects');
  if (!existsSync(dir)) return [];
  const out: ProjectConfig[] = [];
  for (const f of readdirSync(dir).sort()) {
    if (!/\.ya?ml$/.test(f)) continue;
    let doc: unknown;
    try { doc = parse(readFileSync(join(dir, f), 'utf8')); } catch (e) {
      throw new ConfigError(`Invalid YAML in ${join(dir, f)}: ${(e as Error).message}`);
    }
    if (!doc || typeof doc !== 'object') continue;
    const c = doc as ProjectConfig;
    if (!c.name) c.name = f.replace(/\.ya?ml$/, '');
    c.roots = Array.isArray(c.roots) ? c.roots.map(String) : [];
    out.push(c);
  }
  return out;
}

export interface Matched { config: ProjectConfig; repoRoot: string }

export function matchProject(configs: ProjectConfig[], mainRoot: string | null): ProjectConfig | null {
  if (!mainRoot) return null;
  const r = real(mainRoot);
  for (const c of configs) {
    if (c.roots.some((root) => real(expandTilde(root)) === r)) return c;
  }
  return null;
}

/** Resolve the project for a directory. The repo root used for running things is the git top level of cwd. */
export function resolveProject(cwd: string): Matched {
  const main = mainRepoRoot(cwd);
  const configs = loadProjects();
  const config = matchProject(configs, main);
  if (!config) {
    throw new ConfigError(
      `No project config matches ${main ?? cwd}. Run \`nune init\` in the repository, then edit ${join(nuneHome(), 'projects')}/<name>.yml.`,
    );
  }
  return { config, repoRoot: gitTopLevel(cwd) ?? (main as string) };
}
