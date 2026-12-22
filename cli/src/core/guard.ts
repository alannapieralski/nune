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
const DATABASE_DUMP = /\.(sql|sql\.gz|dump)$/i;

export function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, '');
  } catch {
    return null;
  }
}

export function isLocalHost(host: string | null): boolean {
  if (!host) return false;
  return LOCAL_HOSTS.includes(host) || LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export const isLocalUrl = (url: string) => isLocalHost(hostOf(url));

export function isAnalyticsHost(host: string | null): boolean {
  if (!host) return false;
  return ANALYTICS_HOSTS.some((analyticsHost) => host === analyticsHost || host.endsWith(`.${analyticsHost}`));
}

export function isSecretPath(path: string): boolean {
  const fileName = path.split(/[\\/]/).pop() ?? path;
  return SECRET_FILES.includes(fileName) || fileName.startsWith('.env.') || DATABASE_DUMP.test(fileName);
}
