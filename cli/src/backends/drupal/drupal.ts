import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { join } from 'node:path';
import { UsageError } from '../../core/args.js';
import { ConfigError, type ProjectConfig } from '../../core/config.js';
import { GuardrailError, isLocalUrl } from '../../core/guard.js';

export interface CommandResult { code: number; stdout: Buffer; stderr: string }
export interface EnvCheck { name: string; ok: boolean; detail: string; fix?: string }

const REFUSED_DRUSH = new Set([
  'sql:drop', 'sql-drop', 'sql:sync', 'sql-sync', 'sql:dump', 'sql-dump',
  'core:rsync', 'core-rsync', 'rsync', 'site:install', 'site-install', 'si',
]);

export function assertSafeDrush(args: string[]): void {
  const refused = args.find((a) => REFUSED_DRUSH.has(a) || /^@[\w.-]+$/.test(a));
  if (refused) throw new GuardrailError(`Refused: drush ${refused}. nune does not drop, dump, sync or reinstall databases, and never targets site aliases.`);
}

export function runInContainer(config: ProjectConfig, repoRoot: string, args: string[], input?: string, timeoutS = 600): CommandResult {
  if (config.container === undefined) {
    throw new ConfigError('No container in the project config. Set container, e.g. "docker compose exec -T web", or "" to run on this machine.');
  }
  const [cmd, ...rest] = [...config.container.split(/\s+/).filter(Boolean), ...args];
  const r = spawnSync(cmd, rest, { cwd: repoRoot, input: input ?? '', timeout: timeoutS * 1000, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) return { code: 127, stdout: r.stdout ?? Buffer.alloc(0), stderr: r.error.message };
  return { code: r.status ?? 1, stdout: r.stdout, stderr: r.stderr.toString() };
}

export const drush = (config: ProjectConfig, repoRoot: string, args: string[], input?: string) =>
  runInContainer(config, repoRoot, ['vendor/bin/drush', ...args], input);

const lastLine = (s: string) => s.trim().split('\n').pop()?.trim().slice(0, 300) ?? '';

function drushJson(config: ProjectConfig, repoRoot: string, args: string[]): { data: Record<string, any> | null; error: string } {
  const r = drush(config, repoRoot, [...args, '--format=json']);
  if (r.code !== 0) return { data: null, error: lastLine(r.stderr) || `exit ${r.code}` };
  const text = r.stdout.toString().trim();
  if (!text) return { data: {}, error: '' };
  try { return { data: JSON.parse(text), error: '' }; } catch { return { data: null, error: 'drush did not return JSON' }; }
}

const PHP_FATAL = /(?:<b>Fatal error<\/b>:|^(?:PHP )?Fatal error:)[^\n]*/m;

function siteResponse(config: ProjectConfig): Promise<{ status: number; fatal?: string } | null> {
  const url = config.baseUrl!;
  const options = { timeout: 30_000, rejectUnauthorized: config.ignoreHttpsErrors !== true };
  return new Promise((done) => {
    const req = (url.startsWith('https:') ? httpsRequest : httpRequest)(url, options, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('error', () => done(null));
      res.on('end', () => done({ status: res.statusCode!, fatal: PHP_FATAL.exec(body)?.[0].replace(/<[^>]+>/g, '').slice(0, 300) }));
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => done(null));
    req.end();
  });
}

type Package = { name: string; version: string; source?: { reference?: string } };

const packageId = (p: Package) => (p.version.includes('dev') ? `${p.version}#${p.source?.reference}` : p.version);

function checkPackages(config: ProjectConfig, repoRoot: string): EnvCheck[] {
  const lockFile = join(repoRoot, 'composer.lock');
  if (!existsSync(lockFile)) return [];
  const fix = 'Run composer install in the container, then drush cr';
  const fail = (detail: string): EnvCheck[] => [{ name: 'packages', ok: false, detail, fix }];
  const r = runInContainer(config, repoRoot, ['cat', 'vendor/composer/installed.json']);
  if (r.code !== 0) return fail(`Cannot read vendor/composer/installed.json: ${lastLine(r.stderr)}`);
  const lock = JSON.parse(readFileSync(lockFile, 'utf8'));
  const installed = JSON.parse(r.stdout.toString());
  const have = new Map((installed.packages as Package[]).map((p) => [p.name, packageId(p)]));
  const wanted: Package[] = [...lock.packages, ...(installed.dev === false ? [] : lock['packages-dev'] ?? [])];
  const wrong = wanted.filter((p) => have.get(p.name) !== packageId(p));
  if (!wrong.length) return [{ name: 'packages', ok: true, detail: `${wanted.length} packages match composer.lock` }];
  const first = wrong.slice(0, 3).map((p) => `${p.name} ${have.get(p.name) ?? 'missing'}, lock has ${packageId(p)}`);
  return fail(`${wrong.length} packages differ from composer.lock: ${first.join('; ')}`);
}

export async function checkEnv(config: ProjectConfig, repoRoot: string): Promise<EnvCheck[]> {
  if (!config.baseUrl) throw new ConfigError('No baseUrl in the project config.');
  if (!isLocalUrl(config.baseUrl)) throw new GuardrailError(`Refused: ${config.baseUrl} is not a local host.`);
  const response = await siteResponse(config);
  const broken = response !== null && (response.status >= 500 || response.fatal !== undefined);
  const site: EnvCheck = {
    name: 'site', ok: response !== null && !broken,
    detail: response === null ? `${config.baseUrl} is not reachable` : `${config.baseUrl} returned ${response.status}${response.fatal ? `: ${response.fatal}` : ''}`,
    ...(response === null ? { fix: 'Start the local site' } : broken ? { fix: 'Run composer install in the container, then read the site log' } : {}),
  };
  const packages = checkPackages(config, repoRoot);
  const boot = drushJson(config, repoRoot, ['status']);
  if (boot.data?.bootstrap !== 'Successful') {
    return [site, ...packages, { name: 'drush', ok: false, detail: `Drupal did not boot: ${boot.error || 'no bootstrap'}`, fix: 'Check the containers are up, then run composer install in the container' }];
  }
  const results: EnvCheck[] = [site, ...packages, { name: 'drush', ok: true, detail: `Drupal ${boot.data['drupal-version']}` }];

  const updates = drushJson(config, repoRoot, ['updatedb:status']);
  const pending = Object.keys(updates.data ?? {}).length;
  results.push({
    name: 'updates', ok: updates.data !== null && pending === 0,
    detail: updates.error || `${pending} database updates pending`, ...(pending ? { fix: 'nune env --fix' } : {}),
  });

  const status2 = drushJson(config, repoRoot, ['config:status']);
  const drifted = Object.keys(status2.data ?? {});
  results.push({
    name: 'config', ok: status2.data !== null && drifted.length === 0,
    detail: status2.error || `${drifted.length} config items differ from sync${drifted.length ? ': ' + drifted.slice(0, 5).join(', ') + (drifted.length > 5 ? ', ...' : '') : ''}`,
    ...(drifted.length ? { fix: 'nune env --fix (imports sync, discards unexported config)' } : {}),
  });

  const search = drushJson(config, repoRoot, ['search-api:status']);
  for (const index of Object.values(search.data ?? {})) {
    const complete = Number(index.indexed) >= Number(index.total);
    results.push({ name: `search:${index.id}`, ok: complete, detail: `${index.indexed} of ${index.total} items indexed`, ...(complete ? {} : { fix: 'nune env --fix' }) });
  }
  return results;
}

export function fixEnv(config: ProjectConfig, repoRoot: string, runDir: string): void {
  if (existsSync(join(runDir, 'config-before'))) {
    throw new UsageError('This run has a config baseline, so importing sync could discard config you have not exported. Run `nune config --write` and `nune stop` first.');
  }
  const steps = [['updatedb', '-y'], ['config:import', '-y'], ['cache:rebuild']];
  const search = drushJson(config, repoRoot, ['search-api:status']);
  if (Object.keys(search.data ?? {}).length) steps.push(['search-api:index']);
  for (const args of steps) {
    const r = drush(config, repoRoot, args);
    if (r.code !== 0) throw new ConfigError(`drush ${args.join(' ')} failed: ${lastLine(r.stderr)}`);
  }
}

export function loginLink(config: ProjectConfig, repoRoot: string, user: string): string {
  const r = drush(config, repoRoot, ['user:login', `--name=${user}`, `--uri=${config.baseUrl}`, '--no-browser']);
  const url = lastLine(r.stdout.toString());
  if (r.code !== 0 || !/^https?:\/\//.test(url)) throw new ConfigError(`No login link for "${user}": ${lastLine(r.stderr) || 'drush returned no URL'}`);
  if (!isLocalUrl(url)) throw new GuardrailError('Refused: the login link is not on a local host.');
  return url;
}
