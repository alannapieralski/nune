import type { Locator, Page } from 'playwright-core';
import { firstLineOf } from '../core/errors.js';
import { isRecord } from '../core/record.js';

export type Expectation = {
  selector?: string;
  url?: string;
  visible?: boolean;
  focused?: boolean;
  reachable?: boolean;
  text?: string;
  value?: string;
  count?: number;
  attr?: Record<string, string | null>;
  css?: Record<string, string>;
};

type ElementCheck = (element: Locator, expected: Expectation) => Promise<string | null>;

const POLL_INTERVAL_MS = 100;
const TEXT_LENGTH = 80;

export const ELEMENT_EXPECTATIONS = ['visible', 'focused', 'reachable', 'text', 'value', 'count', 'attr', 'css'];
const EXPECTATIONS = ['selector', 'url', ...ELEMENT_EXPECTATIONS];

export function isExpectation(value: unknown): value is Expectation {
  if (!isRecord(value)) return false;
  const isNamed = [value.selector, value.url].some((name) => typeof name === 'string' && name !== '');
  const keys = Object.keys(value);
  const hasOnlySelector = keys.length === 1 && Boolean(value.selector);
  return isNamed && !hasOnlySelector && keys.every((key) => EXPECTATIONS.includes(key));
}

/** Finds why a real pointer could not use the element where it is now. Runs in the page. */
function findObstruction(element: Element): string | null {
  const probePoints = [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]] as const;
  const describe = (found: Element | null) => {
    if (!found) return 'nothing';
    const tag = found.tagName.toLowerCase();
    if (found.id) return `${tag}#${found.id}`;
    const firstClass = found.getAttribute('class')?.trim().split(/\s+/)[0];
    return firstClass ? `${tag}.${firstClass}` : tag;
  };
  const boxes = [...element.getClientRects()].filter((box) => box.width > 0 && box.height > 0);
  if (boxes.length === 0) return 'it has no size';
  const points = boxes.flatMap((box) =>
    probePoints.map(([across, down]) => ({ x: box.left + box.width * across, y: box.top + box.height * down })));
  for (const { x, y } of points) {
    const position = `(${Math.round(x)}, ${Math.round(y)})`;
    const isOutside = x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight;
    if (isOutside) return `part of it is outside the viewport ${position}`;
    const found = document.elementFromPoint(x, y);
    if (!element.contains(found)) return `it is covered or clipped at ${position}; found ${describe(found)}`;
  }
  return null;
}

const checkVisible: ElementCheck = async (element, { visible }) => {
  if (visible === undefined || (await element.isVisible()) === visible) return null;
  return visible ? 'is not visible' : 'is visible';
};

const checkFocused: ElementCheck = async (element, { focused }) => {
  if (focused === undefined) return null;
  const hasFocus = await element.evaluate((node) => node === document.activeElement);
  if (hasFocus === focused) return null;
  return focused ? 'does not have focus' : 'has focus';
};

const checkReachable: ElementCheck = async (element, { reachable }) => {
  if (reachable === undefined) return null;
  const obstruction = await element.evaluate(findObstruction);
  if (reachable) return obstruction && `is not reachable: ${obstruction}`;
  return obstruction ? null : 'is reachable';
};

const checkText: ElementCheck = async (element, { text }) => {
  if (text === undefined) return null;
  const actual = (await element.innerText()).replace(/\s+/g, ' ').trim();
  return actual.includes(text) ? null : `text is "${actual.slice(0, TEXT_LENGTH)}", expected "${text}"`;
};

const checkValue: ElementCheck = async (element, { value }) => {
  if (value === undefined) return null;
  const actual = await element.inputValue();
  return actual === value ? null : `value is "${actual}", expected "${value}"`;
};

const checkCss: ElementCheck = async (element, { css }) => {
  if (!css) return null;
  const readStyles = (node: Element, properties: string[]) =>
    properties.map((property) => getComputedStyle(node).getPropertyValue(property));
  const actual = await element.evaluate(readStyles, Object.keys(css));
  for (const [index, [property, expected]] of Object.entries(css).entries()) {
    if (actual[index] !== String(expected)) return `${property} is "${actual[index]}", expected "${expected}"`;
  }
  return null;
};

const checkAttributes: ElementCheck = async (element, { attr }) => {
  for (const [name, expected] of Object.entries(attr ?? {})) {
    const actual = await element.getAttribute(name);
    if (actual !== expected) return `${name} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`;
  }
  return null;
};

const ELEMENT_CHECKS = [checkVisible, checkFocused, checkReachable, checkText, checkValue, checkCss, checkAttributes];

function needsElement({ visible, focused, reachable, text, value, attr, css }: Expectation): boolean {
  const isAsserted = (expected: unknown) => expected !== undefined && expected !== false;
  return visible === true || [focused, reachable, text, value, attr, css].some(isAsserted);
}

async function findMismatch(page: Page, expected: Expectation): Promise<string | null> {
  const { url, selector, count } = expected;
  if (url !== undefined && !page.url().includes(url)) return `url is ${page.url()}, expected it to contain ${url}`;
  if (!selector) return null;
  const element = page.locator(selector);
  const actualCount = await element.count();
  if (count !== undefined && actualCount !== count) return `${selector} matched ${actualCount}, expected ${count}`;
  if (actualCount === 0) return needsElement(expected) ? `nothing matches ${selector}` : null;
  for (const check of ELEMENT_CHECKS) {
    const mismatch = await check(element, expected);
    if (mismatch) return `${selector} ${mismatch}`;
  }
  return null;
}

/** Waits until the page is as expected, or fails with the last difference. */
export async function expectSoon(page: Page, expected: Expectation, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  const readMismatch = () => findMismatch(page, expected).catch(firstLineOf);
  for (let mismatch = await readMismatch(); mismatch; mismatch = await readMismatch()) {
    if (Date.now() > deadline) throw new Error(mismatch);
    await page.waitForTimeout(POLL_INTERVAL_MS);
  }
}
