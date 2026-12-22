import type { Page } from 'playwright-core';
import { parse } from 'yaml';
import { isRecord } from '../../../canon/core/data/record.js';
import { UsageError } from '../../../canon/core/errors.js';
import { firstLineOf } from '../../../canon/core/text/text.js';
import { ELEMENT_EXPECTATIONS } from './expectation.js';
import { STEP_PARSERS, STEP_TIMEOUT_MS, type RunStep } from './parsers.js';

type Step = {
  action: string;
  description: string;
  run: RunStep;
};
type StepOutcome = {
  passed: number;
  total: number;
  failed?: {
    step: number;
    action: string;
    error: string;
  };
};

const DESCRIPTION_LENGTH = 150;
const STEP_ERROR_LENGTH = 250;

function invalidStep(item: unknown, index: number): UsageError {
  const expectations = ELEMENT_EXPECTATIONS.join(', ');

  return new UsageError(
    `Step ${index + 1} is not valid: ${JSON.stringify(item)}. Use click, hover, focus, scrollTo, press, type {into, text}, select {from, option}, resize [w, h], wait, or expect {selector or url, and ${expectations}}.`,
  );
}

function parseStep(item: unknown, index: number): Step {
  let entries: [string, unknown][] = [];

  if (isRecord(item)) {
    entries = Object.entries(item);
  }

  const [entry, ...otherEntries] = entries;
  const [action = '', value] = entry ?? [];

  if (otherEntries.length > 0) {
    throw invalidStep(item, index);
  }

  const run = STEP_PARSERS.get(action)?.(value);

  if (!run) {
    throw invalidStep(item, index);
  }

  return {
    action,
    description: JSON.stringify(item).slice(0, DESCRIPTION_LENGTH),
    run,
  };
}

function parseSteps(text: string): Step[] {
  const document: unknown = parse(text);

  if (!Array.isArray(document) || document.length === 0) {
    throw new UsageError('A steps file is a YAML list, e.g. "- click: \'#tab-2\'".');
  }

  return document.map(parseStep);
}

/** Runs the steps in order and stops at the first that fails. */
async function runSteps(page: Page, steps: Step[]): Promise<StepOutcome> {
  page.setDefaultTimeout(STEP_TIMEOUT_MS);

  const total = steps.length;

  for (const [index, step] of steps.entries()) {
    try {
      await step.run(page);
    } catch (error) {
      const message = firstLineOf(error).slice(0, STEP_ERROR_LENGTH);

      const failed = {
        step: index + 1,
        action: step.description,
        error: message,
      };

      return {
        passed: index,
        total,
        failed,
      };
    }
  }

  return {
    passed: total,
    total,
  };
}

export {
  parseSteps,
  runSteps,
  type Step,
  type StepOutcome,
};
