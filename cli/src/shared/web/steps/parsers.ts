import type { Locator, Page } from 'playwright-core';
import { z } from 'zod';
import { expectSoon } from './expectation.js';
import { expectationSchema, nameSchema, selectSchema, typeSchema, viewportSchema } from './step_schemas.js';

type RunStep = (page: Page) => Promise<void>;
type StepParser = (value: unknown) => RunStep | null;

const STEP_TIMEOUT_MS = 5000;

/** A parser for one kind of step: null when the value does not fit the schema. */
function stepOf<Value>(schema: z.ZodType<Value>, run: (page: Page, value: Value) => Promise<unknown>): StepParser {
  return function parseStepValue(input) {
    const parsed = schema.safeParse(input);

    if (!parsed.success) {
      return null;
    }

    return async (page) => {
      await run(page, parsed.data);
    };
  };
}

function onElement(use: (element: Locator) => Promise<unknown>): StepParser {
  return stepOf(nameSchema, (page, selector) => use(page.locator(selector)));
}

const parsePress = stepOf(nameSchema, (page, key) => page.keyboard.press(key));

const parseType = stepOf(typeSchema, async (page, { into, text }) => {
  await page.locator(into).click();
  await page.locator(into).pressSequentially(text);
});

const parseSelect = stepOf(selectSchema, (page, { from, option }) => page.locator(from).selectOption(option));

const parseResize = stepOf(viewportSchema, (page, [width, height]) => page.setViewportSize({
  width,
  height,
}));

const waitForElement = onElement((element) => element.waitFor());

const waitForTime = stepOf(z.number(), (page, delayMs) => page.waitForTimeout(delayMs));

const parseWait: StepParser = function parseWait(value) {
  return waitForTime(value) ?? waitForElement(value);
};

const parseExpect = stepOf(expectationSchema, (page, expected) => expectSoon(page, expected, STEP_TIMEOUT_MS));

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
