import { describe, expect, it } from 'vitest';
import { isAnalyticsHost, isLocalUrl, isSecretPath } from '../../../src/canon/core/guard.js';

describe('isLocalUrl', () => {
  it.each([
    'http://localhost:8080/', 'https://127.0.0.1/x', 'http://[::1]:3000/', 'http://app.localhost/',
    'https://site.ddev.site/', 'http://foo.test/', 'http://LOCALHOST/',
  ])('allows %s', (url) => {
    expect(isLocalUrl(url)).toBe(true);
  });

  it.each([
    'https://example.com/', 'http://localhost.evil.com/', 'http://evil-localhost/', 'http://10.0.0.1/',
    'http://ddev.site.evil.com/', 'not a url', '',
  ])('refuses "%s"', (url) => {
    expect(isLocalUrl(url)).toBe(false);
  });
});

describe('isAnalyticsHost', () => {
  it.each([
    'www.google-analytics.com', 'googletagmanager.com', 'stats.g.doubleclick.net', 'static.hotjar.com',
    'connect.facebook.net', 'www.clarity.ms', 'cdn.segment.com',
  ])('recognises %s', (host) => {
    expect(isAnalyticsHost(host)).toBe(true);
  });

  it.each(['localhost', 'notgoogle-analytics.com', null])('leaves %s alone', (host) => {
    expect(isAnalyticsHost(host)).toBe(false);
  });
});

describe('isSecretPath', () => {
  it.each([
    '.env', 'a/.env.local', 'sites/default/settings.local.php', 'db/backup.sql', 'x.sql.gz', 'dump.DUMP', 'C:\\site\\.env',
    'certs/site.pem', 'keys/private.key', 'auth.json', 'web/.npmrc', 'db.sql.bz2', 'db.sql.zip', 'db.sql.xz',
  ])('flags %s', (path) => {
    expect(isSecretPath(path)).toBe(true);
  });

  it.each(['src/environment.ts', 'settings.php', 'docs/sql.md', 'config/sync/key.key.api.yml', 'src/monkey.ts', 'locales/en/auth.json'])('allows %s', (path) => {
    expect(isSecretPath(path)).toBe(false);
  });
});
