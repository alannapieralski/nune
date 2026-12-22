import { ConfigError, GuardrailError } from '../../../canon/core/errors.js';
import { hostOf, isHttpUrl, isLocalUrl } from '../../../canon/core/guard.js';
import type { ProjectConfig } from '../../../canon/core/project/config_types.js';
import type { WebSite } from '../web_site.js';
import { TRAILING_SLASHES } from '../../../canon/core/text/text.js';

type Target = {
  url: string;
  label: string;
  fileName: string;
};
type TargetContext = {
  config: ProjectConfig;
  runDir: string;
  site: WebSite;
};

const FIXTURE_PREFIX = '@';
const SLUG_LENGTH = 80;
const SCHEME = /^https?:\/\//;
const UNSAFE_FILE_CHARACTERS = /[^A-Za-z0-9._-]+/g;
const EDGE_UNDERSCORES = /^_+|_+$/g;

function siteUrl(config: ProjectConfig, path: string): string {
  if (isHttpUrl(path)) {
    return path;
  }

  if (!config.baseUrl) {
    throw new ConfigError('No baseUrl in the project config. Set baseUrl, or pass a full URL.');
  }

  let rootedPath = path;

  if (!path.startsWith('/')) {
    rootedPath = `/${path}`;
  }

  return config.baseUrl.replace(TRAILING_SLASHES, '') + rootedPath;
}

function fixtureLink(target: string, { runDir, site }: TargetContext): string {
  const name = target.slice(FIXTURE_PREFIX.length);
  const url = site.fixtureUrl(runDir, name);

  if (!url) {
    throw new ConfigError(`No fixture page "${target}". Run \`nune seed\` first.`);
  }

  return url;
}

function unknownPage(target: string, knownNames: string[]): ConfigError {
  const knownPages = knownNames.join(', ') || 'none';

  return new ConfigError(`Unknown page "${target}". Known pages: ${knownPages}. Use a path starting with / or a full URL.`);
}

/** A target named in files and reports by the name it was asked for. */
function namedTarget(name: string, url: string): Target {
  return {
    url,
    label: name,
    fileName: slug(name),
  };
}

function findTarget(target: string, context: TargetContext): Target {
  const { config } = context;
  const pages = new Map(Object.entries(config.pages ?? {}));
  const page = pages.get(target);

  if (page !== undefined) {
    return namedTarget(target, siteUrl(config, page));
  }

  if (isHttpUrl(target)) {
    return {
      url: target,
      label: 'url',
      fileName: slug(target),
    };
  }

  if (target.startsWith(FIXTURE_PREFIX)) {
    return namedTarget(target, siteUrl(config, fixtureLink(target, context)));
  }

  if (target.startsWith('/')) {
    return namedTarget(target, siteUrl(config, target));
  }

  throw unknownPage(target, [...pages.keys()]);
}

/** Turns a page name, path, @fixture or URL into a local URL. */
function resolveTarget(target: string, context: TargetContext): Target {
  const resolved = findTarget(target, context);

  if (isLocalUrl(resolved.url)) {
    return resolved;
  }

  const refusedHost = hostOf(resolved.url) ?? resolved.url;
  throw new GuardrailError(
    `Refused: ${refusedHost} is not a local host. nune only drives localhost, 127.0.0.1, ::1, *.localhost, *.ddev.site and *.test.`,
  );
}

/** Text in a form that is safe in a file name. */
function slug(text: string): string {
  const withoutScheme = text.replace(SCHEME, '');
  const safeText = withoutScheme.replace(UNSAFE_FILE_CHARACTERS, '_').replace(EDGE_UNDERSCORES, '');

  return safeText.slice(0, SLUG_LENGTH) || 'page';
}

export {
  resolveTarget,
  slug,
  type Target,
};
