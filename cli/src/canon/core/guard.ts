const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];
const LOCAL_SUFFIXES = ['.localhost', '.ddev.site', '.test'];

const ANALYTICS_HOSTS = [
  'google-analytics.com',
  'googletagmanager.com',
  'doubleclick.net',
  'hotjar.com',
  'hotjar.io',
  'facebook.net',
  'clarity.ms',
  'segment.com',
  'segment.io',
];

const SECRET_FILES = ['.env', 'settings.local.php'];
const ENVIRONMENT_FILE_PREFIX = '.env.';
const DATABASE_DUMP = /\.(sql|sql\.gz|dump)$/i;
const IPV6_BRACKETS = /^\[|\]$/g;
const PATH_SEPARATOR = /[\\/]/;
const HTTP_URL = /^https?:\/\//i;

function isHttpUrl(text: string): boolean {
  return HTTP_URL.test(text);
}

function hostOf(url: string): string | null {
  try {
    const hostname = new URL(url).hostname.toLowerCase();

    return hostname.replace(IPV6_BRACKETS, '');
  } catch {
    return null;
  }
}

function isLocalHost(host: string | null): boolean {
  if (!host) {
    return false;
  }

  const hasLocalSuffix = LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));

  return LOCAL_HOSTS.includes(host) || hasLocalSuffix;
}

function isLocalUrl(url: string): boolean {
  return isLocalHost(hostOf(url));
}

function isAnalyticsHost(host: string | null): boolean {
  if (!host) {
    return false;
  }

  return ANALYTICS_HOSTS.some((analyticsHost) => host === analyticsHost || host.endsWith(`.${analyticsHost}`));
}

function isSecretPath(path: string): boolean {
  const fileName = path.split(PATH_SEPARATOR).pop() ?? path;
  const isSecretFile = SECRET_FILES.includes(fileName) || fileName.startsWith(ENVIRONMENT_FILE_PREFIX);

  return isSecretFile || DATABASE_DUMP.test(fileName);
}

export {
  hostOf,
  isAnalyticsHost,
  isHttpUrl,
  isLocalHost,
  isLocalUrl,
  isSecretPath,
};
