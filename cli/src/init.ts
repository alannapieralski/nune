import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { nuneHome, ConfigError } from './config.js';
import { mainRepoRoot, gitTopLevel } from './git.js';

interface Pkg {
  main?: unknown; exports?: unknown; files?: unknown;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

function readPkg(dir: string): Pkg | null {
  const p = join(dir, 'package.json');
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')) as Pkg; } catch { return null; }
}

export function guessType(root: string): string {
  const pkg = readPkg(root);
  let composerDrupal = false;
  const cj = join(root, 'composer.json');
  if (existsSync(cj)) {
    try { composerDrupal = /drupal/i.test(readFileSync(cj, 'utf8')); } catch { /* ignore */ }
  }
  if (existsSync(join(root, 'docroot')) || existsSync(join(root, 'web', 'core')) || composerDrupal) return 'drupal';
  if (pkg) {
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (deps.vue && deps.vite) return 'vue-app';
    if (pkg.main || pkg.exports || pkg.files) return 'npm-package';
  }
  return 'vue-app';
}

export function detectChecks(root: string): Record<string, string> {
  const scripts = readPkg(root)?.scripts ?? {};
  const out: Record<string, string> = {};
  const pick = (key: string, names: string[]) => {
    const n = names.find((x) => scripts[x]);
    if (n) out[key] = `npm run ${n}`;
  };
  pick('lint', ['lint']);
  pick('typecheck', ['typecheck', 'type-check', 'tsc']);
  pick('test', ['test']);
  pick('build', ['build']);
  return out;
}

function guessContainer(root: string): string {
  if (existsSync(join(root, '.ddev'))) return 'ddev exec';
  return ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'].some((f) => existsSync(join(root, f))) ? 'docker compose exec -T web' : '';
}

export function runInit(cwd: string, name: string | undefined, force: boolean): { file: string; name: string; type: string } {
  const main = mainRepoRoot(cwd);
  const top = gitTopLevel(cwd);
  if (!main || !top) throw new ConfigError('Not inside a git repository. Run `nune init` from the repository you want to set up.');
  const projName = (name ?? basename(main)).replace(/[^A-Za-z0-9._-]/g, '-');
  const file = join(nuneHome(), 'projects', `${projName}.yml`);
  if (existsSync(file) && !force) throw new ConfigError(`${file} already exists. Use --force to overwrite.`);
  const type = guessType(top);
  const checks = detectChecks(top);
  const home = homedir();
  const rootStr = main.startsWith(home + '/') ? '~' + main.slice(home.length) : main;
  const lines = [
    `# ${file}`,
    `name: ${projName}`,
    `roots: [${JSON.stringify(rootStr)}]   # worktrees of this repo match too`,
    `type: ${type}                          # drupal | vue-app | npm-package`,
    `# baseUrl: http://localhost:8080      # TODO: set the local site URL`,
    `# ignoreHttpsErrors: true             # local self-signed certificate only`,
  ];
  const container = guessContainer(top);
  if (type === 'drupal') lines.push(`container: ${JSON.stringify(container)}   # prefix for drush and tests, "" to run on this machine`);
  const names = Object.keys(checks);
  if (names.length) {
    lines.push('checks:');
    for (const n of names) lines.push(`  ${n}: { cmd: ${JSON.stringify(checks[n])}, cwd: "." }`);
  } else if (type === 'drupal') {
    lines.push('checks:');
    lines.push(`  phpcs: { cmd: "${container ? container + ' ' : ''}vendor/bin/phpcs --standard=Drupal --report=emacs {files}", ext: [php, module, install, theme], newLinesOnly: true }`);
    lines.push('#   eslint: { cmd: "npx eslint --max-warnings 0 {files}", cwd: "docroot/themes/custom/<theme>/framework", ext: [js, vue], newLinesOnly: true }');
  } else {
    lines.push('checks: {}');
    lines.push('# checks:');
    lines.push('#   eslint: { cmd: "npx eslint {files}", cwd: ".", timeout: 300 }');
  }
  lines.push(
    'widths: { default: [375, 1280], full: [375, 768, 1024, 1280, 1440] }',
    'pages:',
    '  home: /',
    '# mask: [".cookie-banner", "iframe", "canvas"]   # left out of screenshots and compare',
    '# tolerance: 0.001                    # share of pixels that may differ in --compare',
    '# ignoreErrors: ["known console message or URL"]',
    '',
  );
  mkdirSync(join(nuneHome(), 'projects'), { recursive: true });
  writeFileSync(file, lines.join('\n'));
  return { file, name: projName, type };
}
