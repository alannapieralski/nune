import { ConfigError, GuardrailError } from '../../../canon/core/errors.js';
import { hostOf, isHttpUrl, isLocalUrl } from '../../../canon/core/guard.js';
import type { ProjectConfig } from '../../../canon/core/project/config_types.js';
import type { WebSite } from '../web_site.js';
import { TRAILING_SLASHES } from '../../../canon/core/text/text.js';

type Target = {
  url: string;
  label: string;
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

function fixturePath(target: string, { runDir, site }: TargetContext): string {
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

function findTarget(target: string, context: TargetContext): Target {
  const { config } = context;
  const pages = new Map(Object.entries(config.pages ?? {}));
  const page = pages.get(target);

  if (page !== undefined) {
    return {
      url: siteUrl(config, page),
      label: target,
    };
  }

  if (isHttpUrl(target)) {
    return {
      url: target,
      label: 'url',
    };
  }

  if (target.startsWith(FIXTURE_PREFIX)) {
    return {
      url: siteUrl(config, fixturePath(target, context)),
      label: target,
    };
  }

  if (target.startsWith('/')) {
    return {
      url: siteUrl(config, target),
      label: target,
    };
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

function targetSlug({ url, label }: Target): string {
  if (label === 'url') {
    return slug(url);
  }

  return slug(label);
}

export {
  resolveTarget,
  slug,
  targetSlug,
  type Target,
};
