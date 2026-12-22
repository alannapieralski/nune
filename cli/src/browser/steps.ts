import type { Locator, Page } from 'playwright-core';
import { parse } from 'yaml';
import { firstLineOf, UsageError } from '../core/errors.js';
import { isRecord } from '../core/record.js';
import { ELEMENT_EXPECTATIONS, expectSoon, isExpectation } from './expectation.js';
import { isViewportSide } from './viewport.js';

type RunStep = (page: Page) => Promise<void>;
type StepParser = (value: unknown) => RunStep | null;

export type Step = { action: string; description: string; run: RunStep };
export type StepOutcome = { passed: number; total: number; failed?: { step: number; action: string; error: string } };

const STEP_TIMEOUT_MS = 5000;
const DESCRIPTION_LENGTH = 150;
const ERROR_LENGTH = 250;

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

const isViewport = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(isViewportSide);

const onElement = (use: (element: Locator) => Promise<unknown>): StepParser => (selector) => {
  if (!isText(selector)) return null;
  return async (page) => {
    await use(page.locator(selector));
  };
};

const parsePress: StepParser = (key) => (isText(key) ? (page) => page.keyboard.press(key) : null);

const parseType: StepParser = (value) => {
  if (!isRecord(value)) return null;
  const { into, text } = value;
  if (!isText(into) || typeof text !== 'string') return null;
  return async (page) => {
    await page.locator(into).click();
    await page.locator(into).pressSequentially(text);
  };
};

const parseSelect: StepParser = (value) => {
  if (!isRecord(value)) return null;
  const { from, option } = value;
  if (!isText(from) || option === undefined) return null;
  return async (page) => {
    await page.locator(from).selectOption(String(option));
  };
};

const parseResize: StepParser = (size) => {
  if (!isViewport(size)) return null;
  const [width, height] = size;
  return (page) => page.setViewportSize({ width, height });
};

const waitForElement = onElement((element) => element.waitFor());

const parseWait: StepParser = (value) =>
  (typeof value === 'number' ? (page) => page.waitForTimeout(value) : waitForElement(value));

const parseExpect: StepParser = (value) =>
  (isExpectation(value) ? (page) => expectSoon(page, value, STEP_TIMEOUT_MS) : null);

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

function parseStep(item: unknown, index: number): Step {
  const [entry, ...otherEntries] = isRecord(item) ? Object.entries(item) : [];
  const [action = '', value] = entry ?? [];
  const run = otherEntries.length === 0 ? STEP_PARSERS.get(action)?.(value) : null;
  if (!run) {
    throw new UsageError(`Step ${index + 1} is not valid: ${JSON.stringify(item)}. Use click, hover, focus, scrollTo, press, type {into, text}, select {from, option}, resize [w, h], wait, or expect {selector or url, and ${ELEMENT_EXPECTATIONS.join(', ')}}.`);
  }
  return { action, description: JSON.stringify(item).slice(0, DESCRIPTION_LENGTH), run };
}

export function parseSteps(text: string): Step[] {
  const document: unknown = parse(text);
  if (!Array.isArray(document) || document.length === 0) {
    throw new UsageError('A steps file is a YAML list, e.g. "- click: \'#tab-2\'".');
  }
  return document.map(parseStep);
}

/** Runs the steps in order and stops at the first that fails. */
export async function runSteps(page: Page, steps: Step[]): Promise<StepOutcome> {
  page.setDefaultTimeout(STEP_TIMEOUT_MS);
  const total = steps.length;
  for (const [index, step] of steps.entries()) {
    try {
      await step.run(page);
    } catch (error) {
      const failed = { step: index + 1, action: step.description, error: firstLineOf(error).slice(0, ERROR_LENGTH) };
      return { passed: index, total, failed };
    }
  }
  return { passed: total, total };
}
