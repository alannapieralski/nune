import type { Browser, BrowserContext } from 'playwright-core';
import { ConfigError } from '../../../canon/core/errors.js';
import { allowsAnyCertificate } from '../../../canon/core/project/config.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import type { WebSite } from '../web_site.js';
import { closeQuietly } from './close.js';
import { guardRequests } from './request_guard.js';

type Session = Awaited<ReturnType<BrowserContext['storageState']>>;
type LoginRequest = {
  project: Project;
  runDir: string;
  user: string;
  site: WebSite;
};

async function openLoginLink(context: BrowserContext, link: string, user: string): Promise<void> {
  const page = await context.newPage();

  await page.goto(link, {
    waitUntil: 'domcontentloaded',
  }).catch(() => {
    throw new ConfigError(`Could not open the login link for "${user}".`);
  });
}

/** Logs in through a one-time link and returns the cookies to reuse. */
async function logIn(browser: Browser, { project, runDir, user, site }: LoginRequest): Promise<Session> {
  const link = site.createLoginLink(project, runDir, user);

  const context = await browser.newContext({
    ignoreHTTPSErrors: allowsAnyCertificate(project.config),
  });

  try {
    await guardRequests(context);
    await openLoginLink(context, link, user);

    const session = await context.storageState();
    const hasSessionCookie = session.cookies.some((cookie) => site.sessionCookie.test(cookie.name));

    if (!hasSessionCookie) {
      throw new ConfigError(`Logging in as "${user}" did not start a session.`);
    }

    return session;
  } finally {
    await closeQuietly(context);
  }
}

export {
  logIn,
  type Session,
};
