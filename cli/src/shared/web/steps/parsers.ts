import type { Locator, Page } from 'playwright-core';
import { isRecord } from '../../../canon/core/data/record.js';
import { isViewportSide } from '../page/viewport.js';
import { expectSoon, isExpectation } from './expectation.js';

type RunStep = (page: Page) => Promise<void>;
type StepParser = (value: unknown) => RunStep | null;

const STEP_TIMEOUT_MS = 5000;
const SIDES_OF_A_VIEWPORT = 2;

function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

function isViewport(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === SIDES_OF_A_VIEWPORT && value.every(isViewportSide);
}

function onElement(use: (element: Locator) => Promise<unknown>): StepParser {
  return function parseElementStep(selector) {
    if (!isText(selector)) {
      return null;
    }

    return async (page) => {
      await use(page.locator(selector));
    };
  };
}

const parsePress: StepParser = function parsePress(key) {
  if (!isText(key)) {
    return null;
  }

  return (page) => page.keyboard.press(key);
};

const parseType: StepParser = function parseType(value) {
  if (!isRecord(value)) {
    return null;
  }

  const { into, text } = value;

  if (!isText(into) || typeof text !== 'string') {
    return null;
  }

  return async (page) => {
    await page.locator(into).click();
    await page.locator(into).pressSequentially(text);
  };
};

const parseSelect: StepParser = function parseSelect(value) {
  if (!isRecord(value)) {
    return null;
  }

  const { from, option } = value;

  if (!isText(from) || option === undefined) {
    return null;
  }

  return async (page) => {
    await page.locator(from).selectOption(String(option));
  };
};

const parseResize: StepParser = function parseResize(size) {
  if (!isViewport(size)) {
    return null;
  }

  const [width, height] = size;

  return (page) => page.setViewportSize({
    width,
    height,
  });
};

const waitForElement = onElement((element) => element.waitFor());

const parseWait: StepParser = function parseWait(value) {
  if (typeof value === 'number') {
    return (page) => page.waitForTimeout(value);
  }

  return waitForElement(value);
};

const parseExpect: StepParser = function parseExpect(value) {
  if (!isExpectation(value)) {
    return null;
  }

  return (page) => expectSoon(page, value, STEP_TIMEOUT_MS);
};

const STEP_PARSERS = new Map<string, StepParser>([
  ['click', onElement((element) => element.click())],
  ['hover', onElement((element) => element.hover())],
  ['focus', onElement((element) => element.focus())],
  ['scrollTo', onElement((element) => element.scrollIntoViewIfNeeded())],
  ['press', parsePress],
  ['type', parseType],
  ['select', parseSelect],
  ['resize', parseResize],
  ['wait', parseWait],
  ['expect', parseExpect],
]);

export {
  STEP_PARSERS,
  STEP_TIMEOUT_MS,
  type RunStep,
};
