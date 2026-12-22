import type { Browser, BrowserContext } from 'playwright-core';
import { createLoginLink } from '../backends/drupal/login_link.js';
import type { Project } from '../core/config.js';
import { ConfigError } from '../core/errors.js';

export type Session = Awaited<ReturnType<BrowserContext['storageState']>>;

const DRUPAL_SESSION_COOKIE = /^S?SESS/;

/** Logs in through a one-time link and returns the cookies to reuse. */
export async function logIn(browser: Browser, project: Project, user: string): Promise<Session> {
  const link = createLoginLink(project, user);
  const context = await browser.newContext({ ignoreHTTPSErrors: project.config.ignoreHttpsErrors === true });
  try {
    const page = await context.newPage();
    await page.goto(link, { waitUntil: 'domcontentloaded' }).catch(() => {
      throw new ConfigError(`Could not open the login link for "${user}".`);
    });
    const session = await context.storageState();
    if (!session.cookies.some((cookie) => DRUPAL_SESSION_COOKIE.test(cookie.name))) {
      throw new ConfigError(`Logging in as "${user}" did not start a session.`);
    }
    return session;
  } finally {
    await context.close().catch(() => undefined);
  }
}
