import type { Locator } from 'playwright-core';
import { findObstruction } from './obstruction.js';

type Expectation = {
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

const TEXT_LENGTH = 80;
const WHITESPACE_RUN = /\s+/g;

const checkVisible: ElementCheck = async function checkVisible(element, { visible }) {
  if (visible === undefined) {
    return null;
  }

  const isVisible = await element.isVisible();

  if (isVisible === visible) {
    return null;
  }

  if (visible) {
    return 'is not visible';
  }

  return 'is visible';
};

const checkFocused: ElementCheck = async function checkFocused(element, { focused }) {
  if (focused === undefined) {
    return null;
  }

  const hasFocus = await element.evaluate((node) => node === document.activeElement);

  if (hasFocus === focused) {
    return null;
  }

  if (focused) {
    return 'does not have focus';
  }

  return 'has focus';
};

const checkReachable: ElementCheck = async function checkReachable(element, { reachable }) {
  if (reachable === undefined) {
    return null;
  }

  const obstruction = await element.evaluate(findObstruction);

  if (reachable && obstruction) {
    return `is not reachable: ${obstruction}`;
  }

  if (!reachable && !obstruction) {
    return 'is reachable';
  }

  return null;
};

const checkText: ElementCheck = async function checkText(element, { text }) {
  if (text === undefined) {
    return null;
  }

  const visibleText = await element.innerText();
  const actual = visibleText.replace(WHITESPACE_RUN, ' ').trim();

  if (actual.includes(text)) {
    return null;
  }

  return `text is "${actual.slice(0, TEXT_LENGTH)}", expected "${text}"`;
};

const checkValue: ElementCheck = async function checkValue(element, { value }) {
  if (value === undefined) {
    return null;
  }

  const actual = await element.inputValue();

  if (actual === value) {
    return null;
  }

  return `value is "${actual}", expected "${value}"`;
};

const checkCss: ElementCheck = async function checkCss(element, { css }) {
  if (!css) {
    return null;
  }

  function readStyles(node: Element, properties: string[]): string[] {
    return properties.map((property) => getComputedStyle(node).getPropertyValue(property));
  }

  const properties = Object.keys(css);
  const actual = await element.evaluate(readStyles, properties);

  for (const [index, property] of properties.entries()) {
    const expected = String(css[property]);

    if (actual[index] !== expected) {
      return `${property} is "${actual[index]}", expected "${expected}"`;
    }
  }

  return null;
};

const checkAttributes: ElementCheck = async function checkAttributes(element, { attr }) {
  for (const [name, expected] of Object.entries(attr ?? {})) {
    const actual = await element.getAttribute(name);

    if (actual !== expected) {
      return `${name} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`;
    }
  }

  return null;
};

const ELEMENT_CHECKS = [checkVisible, checkFocused, checkReachable, checkText, checkValue, checkCss, checkAttributes];

export {
  ELEMENT_CHECKS,
  type Expectation,
};
