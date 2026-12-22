import type { Page, Response } from 'playwright-core';
import { messageOf, UnreachableError } from '../core/errors.js';

export const PAGE_TIMEOUT_MS = 60_000;

const NETWORK_IDLE_TIMEOUT_MS = 5000;
const NO_MOTION_CSS = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';
const UNREACHABLE = /ERR_CONNECTION_REFUSED|ECONNREFUSED|ERR_NAME_NOT_RESOLVED|ERR_ADDRESS_UNREACHABLE|ERR_CONNECTION_RESET|ERR_CONNECTION_TIMED_OUT|ENOTFOUND/;

export async function openPage(page: Page, url: string): Promise<Response | null> {
  try {
    return await page.goto(url, { waitUntil: 'load', timeout: PAGE_TIMEOUT_MS });
  } catch (error) {
    if (!UNREACHABLE.test(messageOf(error))) throw error;
    throw new UnreachableError(`Site not reachable at ${url}. Start it, then retry.`);
  }
}

export async function waitUntilSettled(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: NETWORK_IDLE_TIMEOUT_MS }).catch(() => undefined);
}

/** Waits for animations that end, for two seconds at most. */
export const waitForAnimations = (page: Page) => page.evaluate(async () => {
  const isEndless = (animation: Animation) => animation.effect?.getTiming().iterations === Infinity;
  const finished = document.getAnimations()
    .filter((animation) => !isEndless(animation))
    .map((animation) => animation.finished.catch(() => undefined));
  const timeLimit = new Promise((done) => {
    setTimeout(done, 2000);
  });
  await Promise.race([Promise.all(finished), timeLimit]);
});

export const stopMotion = (page: Page) => page.addStyleTag({ content: NO_MOTION_CSS });
