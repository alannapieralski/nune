import { describe, expect, it } from 'vitest';
import { resolveTarget } from '../../../src/shared/web/page/target.js';
import { ConfigError, GuardrailError } from '../../../src/canon/core/errors.js';
import { makeTempDir } from '../../support/paths.js';

const config = {
  name: 'demo',
  roots: [],
  baseUrl: 'http://demo.test/',
  pages: {
    home: '/',
    news: 'news',
    local: 'http://localhost:3000/x',
  },
};

const site = {
  createLoginLink: () => '',
  sessionCookie: /session/,
  fixtureUrl: () => undefined,
};

function resolve(target: string, overrides = {}) {
  return resolveTarget(target, {
    config: {
      ...config,
      ...overrides,
    },
    runDir: makeTempDir(),
    site,
  });
}

describe('resolveTarget', () => {
  it.each([
    ['home', {
      url: 'http://demo.test/',
      label: 'home',
    }],
    ['news', {
      url: 'http://demo.test/news',
      label: 'news',
    }],
    ['local', {
      url: 'http://localhost:3000/x',
      label: 'local',
    }],
    ['/about', {
      url: 'http://demo.test/about',
      label: '/about',
    }],
    ['http://localhost/a', {
      url: 'http://localhost/a',
      label: 'url',
    }],
  ])('turns %s into a URL', (target, expected) => {
    expect(resolve(target)).toMatchObject(expected);
  });

  it('refuses hosts that are not local', () => {
    expect(() => resolve('https://example.com/')).toThrow(GuardrailError);

    expect(() => resolve('home', {
      baseUrl: 'https://example.com',
    })).toThrow(/^Refused: example.com is not a local host/);
  });

  it('lists the known pages when a name is unknown', () => {
    expect(() => resolve('nope')).toThrow(/^Unknown page "nope". Known pages: home, news, local\./);

    expect(() => resolve('nope', {
      pages: undefined,
    })).toThrow(/Known pages: none\./);

    expect(() => resolve('constructor')).toThrow(ConfigError);
  });

  it('explains what is missing', () => {
    expect(() => resolve('/about', {
      baseUrl: undefined,
    })).toThrow(/^No baseUrl in the project config/);

    expect(() => resolve('@clean')).toThrow('No fixture page "@clean". Run `nune seed` first.');
  });
});
