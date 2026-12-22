import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { renderConfig } from './config_template.js';
import { ConfigError } from './errors.js';
import { gitTopLevel, mainRepoRoot } from './git.js';
import { projectFile, projectsDir } from './paths.js';

type ProjectType = 'drupal' | 'vue-app' | 'npm-package';
type PackageJson = {
  main?: unknown;
  exports?: unknown;
  files?: unknown;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const COMPOSE_FILES = ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'];
const SCRIPT_NAMES_BY_CHECK = {
  lint: ['lint'],
  typecheck: ['typecheck', 'type-check', 'tsc'],
  test: ['test'],
  build: ['build'],
};

function readTextFile(path: string): string {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
}

function readPackageJson(root: string): PackageJson | null {
  try {
    return JSON.parse(readTextFile(join(root, 'package.json'))) as PackageJson;
  } catch {
    return null;
  }
}

function isDrupal(root: string): boolean {
  return existsSync(join(root, 'docroot'))
    || existsSync(join(root, 'web', 'core'))
    || /drupal/i.test(readTextFile(join(root, 'composer.json')));
}

function guessType(root: string): ProjectType {
  if (isDrupal(root)) return 'drupal';
  const packageJson = readPackageJson(root);
  const dependencies = { ...packageJson?.dependencies, ...packageJson?.devDependencies };
  if (dependencies.vue && dependencies.vite) return 'vue-app';
  const isPublished = packageJson?.main || packageJson?.exports || packageJson?.files;
  return isPublished ? 'npm-package' : 'vue-app';
}

function guessContainer(root: string): string {
  if (existsSync(join(root, '.ddev'))) return 'ddev exec';
  const hasComposeFile = COMPOSE_FILES.some((fileName) => existsSync(join(root, fileName)));
  return hasComposeFile ? 'docker compose exec -T web' : '';
}

function detectChecks(root: string): Record<string, string> {
  const scripts = readPackageJson(root)?.scripts ?? {};
  const checks: Record<string, string> = {};
  for (const [check, scriptNames] of Object.entries(SCRIPT_NAMES_BY_CHECK)) {
    const script = scriptNames.find((name) => scripts[name]);
    if (script) checks[check] = `npm run ${script}`;
  }
  return checks;
}

function abbreviateHome(path: string): string {
  return path.startsWith(`${homedir()}/`) ? `~${path.slice(homedir().length)}` : path;
}

export function writeStarterConfig(cwd: string, requestedName: string | undefined, canOverwrite: boolean) {
  const mainRoot = mainRepoRoot(cwd);
  const topLevel = gitTopLevel(cwd);
  if (!mainRoot || !topLevel) {
    throw new ConfigError('Not inside a git repository. Run `nune init` from the repository you want to set up.');
  }
  const name = (requestedName ?? basename(mainRoot)).replace(/[^A-Za-z0-9._-]/g, '-');
  const file = projectFile(name);
  if (existsSync(file) && !canOverwrite) throw new ConfigError(`${file} already exists. Use --force to overwrite.`);
  const type = guessType(topLevel);
  const container = guessContainer(topLevel);
  const checks = detectChecks(topLevel);
  mkdirSync(projectsDir(), { recursive: true });
  writeFileSync(file, renderConfig({ file, name, root: abbreviateHome(mainRoot), type, container, checks }));
  return { file, name, type };
}
