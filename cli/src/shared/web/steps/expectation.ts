import type { Page } from 'playwright-core';
import { isRecord } from '../../../canon/core/data/record.js';
import { firstLineOf } from '../../../canon/core/text/text.js';
import { ELEMENT_CHECKS, type Expectation } from './element_checks.js';

const POLL_INTERVAL_MS = 100;
const ELEMENT_EXPECTATIONS = ['visible', 'focused', 'reachable', 'text', 'value', 'count', 'attr', 'css'];
const EXPECTATIONS = ['selector', 'url', ...ELEMENT_EXPECTATIONS];

function isExpectation(value: unknown): value is Expectation {
  if (!isRecord(value)) {
    return false;
  }

  const names = [value.selector, value.url];
  const isNamed = names.some((name) => typeof name === 'string' && name !== '');

  const keys = Object.keys(value);
  const hasOnlySelector = keys.length === 1 && Boolean(value.selector);
  const hasOnlyKnownKeys = keys.every((key) => EXPECTATIONS.includes(key));

  return isNamed && !hasOnlySelector && hasOnlyKnownKeys;
}

function needsElement({ visible, focused, reachable, text, value, attr, css }: Expectation): boolean {
  function isAsserted(expected: unknown): boolean {
    return expected !== undefined && expected !== false;
  }

  return visible === true || [focused, reachable, text, value, attr, css].some(isAsserted);
}

async function findElementMismatch(page: Page, expected: Expectation, selector: string): Promise<string | null> {
  const element = page.locator(selector);
  const actualCount = await element.count();
  const { count } = expected;

  if (count !== undefined && actualCount !== count) {
    return `${selector} matched ${actualCount}, expected ${count}`;
  }

  if (actualCount === 0) {
    if (needsElement(expected)) {
      return `nothing matches ${selector}`;
    }

    return null;
  }

  for (const check of ELEMENT_CHECKS) {
    const mismatch = await check(element, expected);

    if (mismatch) {
      return `${selector} ${mismatch}`;
    }
  }

  return null;
}

async function findMismatch(page: Page, expected: Expectation): Promise<string | null> {
  const { url, selector } = expected;

  if (url !== undefined && !page.url().includes(url)) {
    return `url is ${page.url()}, expected it to contain ${url}`;
  }

  if (!selector) {
    return null;
  }

  return findElementMismatch(page, expected, selector);
}

/** Waits until the page is as expected, or fails with the last difference. */
async function expectSoon(page: Page, expected: Expectation, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  function readMismatch(): Promise<string | null> {
    return findMismatch(page, expected).catch(firstLineOf);
  }

  let mismatch = await readMismatch();

  while (mismatch) {
    if (Date.now() > deadline) {
      throw new Error(mismatch);
    }

    await page.waitForTimeout(POLL_INTERVAL_MS);
    mismatch = await readMismatch();
  }
}

export {
  ELEMENT_EXPECTATIONS,
  expectSoon,
  isExpectation,
};
