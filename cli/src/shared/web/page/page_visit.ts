import type { Page, Response } from 'playwright-core';
import { messageOf, UnreachableError } from '../../../canon/core/errors.js';

const PAGE_TIMEOUT_MS = 60_000;
const NETWORK_IDLE_TIMEOUT_MS = 5000;
const ANIMATION_TIMEOUT_MS = 2000;

const NO_MOTION_CSS = `
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
    caret-color: transparent !important;
    scroll-behavior: auto !important;
  }
`;

const SITE_DOWN_ERRORS = [
  'ERR_CONNECTION_REFUSED',
  'ECONNREFUSED',
  'ERR_NAME_NOT_RESOLVED',
  'ERR_ADDRESS_UNREACHABLE',
  'ERR_CONNECTION_RESET',
  'ERR_CONNECTION_TIMED_OUT',
  'ENOTFOUND',
];

function isSiteDown(error: unknown): boolean {
  const message = messageOf(error);

  return SITE_DOWN_ERRORS.some((code) => message.includes(code));
}

async function openPage(page: Page, url: string): Promise<Response | null> {
  try {
    return await page.goto(url, {
      waitUntil: 'load',
      timeout: PAGE_TIMEOUT_MS,
    });
  } catch (error) {
    if (!isSiteDown(error)) {
      throw error;
    }

    throw new UnreachableError(`Site not reachable at ${url}. Start it, then retry.`);
  }
}

async function waitUntilSettled(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);

  await page.waitForLoadState('networkidle', {
    timeout: NETWORK_IDLE_TIMEOUT_MS,
  }).catch(() => undefined);
}

/** Waits for animations that end, up to a time limit. */
async function waitForAnimations(page: Page): Promise<void> {
  await page.evaluate(async (timeoutMs) => {
    function isEndless(animation: Animation): boolean {
      return animation.effect?.getTiming().iterations === Infinity;
    }

    const endingAnimations = document.getAnimations().filter((animation) => !isEndless(animation));
    const finished = endingAnimations.map((animation) => animation.finished.catch(() => undefined));

    const timeLimit = new Promise((done) => {
      setTimeout(done, timeoutMs);
    });

    await Promise.race([Promise.all(finished), timeLimit]);
  }, ANIMATION_TIMEOUT_MS);
}

async function stopMotion(page: Page): Promise<void> {
  await page.addStyleTag({
    content: NO_MOTION_CSS,
  });
}

export {
  openPage,
  PAGE_TIMEOUT_MS,
  stopMotion,
  waitForAnimations,
  waitUntilSettled,
};
