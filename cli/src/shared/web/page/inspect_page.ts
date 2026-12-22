import type { BrowserContext, Page } from 'playwright-core';
import { messageOf } from '../../../canon/core/errors.js';
import { runAxe } from '../audit/axe.js';
import { guardRequests } from '../session/request_guard.js';
import { runSteps, type Step } from '../steps/steps.js';
import { collectProblems } from './page_problems.js';
import { openPage, PAGE_TIMEOUT_MS, stopMotion, waitForAnimations, waitUntilSettled } from './page_visit.js';
import type { WidthResult } from './width_result.js';

type Inspection = {
  url: string;
  screenshotPath: string;
  steps?: Step[];
  mask: string[];
  knownAxeKeys?: Set<string>;
};
type AuditedWidth = {
  result: WidthResult;
  axeKeys: string[];
};

const AUDIT_ERROR_LENGTH = 200;

async function runStepsOrStopMotion(page: Page, result: WidthResult, steps?: Step[]): Promise<void> {
  if (!steps) {
    await stopMotion(page);

    return;
  }

  result.steps = await runSteps(page, steps);
  await waitForAnimations(page);
}

async function auditAccessibility(page: Page, audited: AuditedWidth, knownKeys?: Set<string>): Promise<void> {
  try {
    const { newViolations, keys } = await runAxe(page, knownKeys);

    audited.axeKeys = keys;
    audited.result.axe = newViolations;

    if (knownKeys) {
      audited.result.axeKnown = keys.filter((key) => knownKeys.has(key)).length;
    }
  } catch (error) {
    audited.result.error = `axe failed: ${messageOf(error)}`.slice(0, AUDIT_ERROR_LENGTH);
  }
}

async function takeScreenshot(page: Page, { screenshotPath, steps, mask }: Inspection): Promise<void> {
  await page.screenshot({
    path: screenshotPath,
    fullPage: !steps,
    animations: 'disabled',
    caret: 'hide',
    mask: mask.map((selector) => page.locator(selector)),
    scale: 'css',
  });
}

function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
}

/** Fills in `partial` as it goes, so what was found before a timeout is kept. */
async function inspectPage(context: BrowserContext, inspection: Inspection, partial: AuditedWidth): Promise<void> {
  const { result } = partial;

  context.setDefaultTimeout(PAGE_TIMEOUT_MS);
  await guardRequests(context);

  const page = await context.newPage();

  collectProblems(page, result);

  const response = await openPage(page, inspection.url);

  result.status = response?.status() ?? null;

  await waitUntilSettled(page);
  await runStepsOrStopMotion(page, result, inspection.steps);

  result.overflowX = await hasHorizontalOverflow(page);

  await auditAccessibility(page, partial, inspection.knownAxeKeys);
  await takeScreenshot(page, inspection);
}

export {
  AUDIT_ERROR_LENGTH,
  inspectPage,
  type AuditedWidth,
  type Inspection,
};
