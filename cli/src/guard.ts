const ANALYTICS = [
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

export function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, '');
  } catch {
    return null;
  }
}

export function isLocalHost(host: string | null): boolean {
  if (!host) return false;
  const h = host.toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h.endsWith('.localhost') ||
    h.endsWith('.ddev.site') ||
    h.endsWith('.test')
  );
}

export function isLocalUrl(url: string): boolean {
  return isLocalHost(hostOf(url));
}

export function isAnalyticsHost(host: string | null): boolean {
  if (!host) return false;
  return ANALYTICS.some((a) => host === a || host.endsWith('.' + a));
}

/** Files nune must never read. */
export function isSecretPath(p: string): boolean {
  const base = p.split(/[\\/]/).pop() ?? p;
  return (
    base === '.env' ||
    base.startsWith('.env.') ||
    base === 'settings.local.php' ||
    /\.(sql|sql\.gz|dump)$/i.test(base)
  );
}

export class GuardrailError extends Error {}
