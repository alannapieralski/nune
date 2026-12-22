import { readFixtures } from '../backends/drupal/fixtures.js';
import type { ProjectConfig } from '../core/config.js';
import { ConfigError, GuardrailError } from '../core/errors.js';
import { hostOf, isLocalUrl } from '../core/guard.js';

export type Target = { url: string; label: string };

const FIXTURE_PREFIX = '@';
const SLUG_LENGTH = 80;

const isFullUrl = (text: string) => /^https?:\/\//i.test(text);

function siteUrl(config: ProjectConfig, path: string): string {
  if (isFullUrl(path)) return path;
  if (!config.baseUrl) throw new ConfigError('No baseUrl in the project config. Set baseUrl, or pass a full URL.');
  return config.baseUrl.replace(/\/+$/, '') + (path.startsWith('/') ? path : `/${path}`);
}

function fixturePath(target: string, runDir: string): string {
  const name = target.slice(FIXTURE_PREFIX.length);
  const fixture = readFixtures(runDir).find((record) => record.name === name);
  if (!fixture?.url) throw new ConfigError(`No fixture page "${target}". Run \`nune seed\` first.`);
  return fixture.url;
}

function findTarget(config: ProjectConfig, target: string, runDir: string): Target {
  const pages = new Map(Object.entries(config.pages ?? {}));
  const page = pages.get(target);
  if (page !== undefined) return { url: siteUrl(config, page), label: target };
  if (isFullUrl(target)) return { url: target, label: 'url' };
  if (target.startsWith(FIXTURE_PREFIX)) return { url: siteUrl(config, fixturePath(target, runDir)), label: target };
  if (target.startsWith('/')) return { url: siteUrl(config, target), label: target };
  const knownPages = [...pages.keys()].join(', ') || 'none';
  throw new ConfigError(`Unknown page "${target}". Known pages: ${knownPages}. Use a path starting with / or a full URL.`);
}

/** Turns a page name, path, @fixture or URL into a local URL. */
export function resolveTarget(config: ProjectConfig, target: string, runDir: string): Target {
  const resolved = findTarget(config, target, runDir);
  if (isLocalUrl(resolved.url)) return resolved;
  throw new GuardrailError(
    `Refused: ${hostOf(resolved.url) ?? resolved.url} is not a local host. nune only drives localhost, 127.0.0.1, ::1, *.localhost, *.ddev.site and *.test.`,
  );
}

/** Text in a form that is safe in a file name. */
export function slug(text: string): string {
  const safe = text.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
  return safe.slice(0, SLUG_LENGTH) || 'page';
}

export const targetSlug = ({ url, label }: Target) => slug(label === 'url' ? url : label);
