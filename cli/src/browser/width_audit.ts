import type { Browser, BrowserContext, Page } from 'playwright-core';
import type { ProjectConfig } from '../core/config.js';
import { messageOf, UnreachableError } from '../core/errors.js';
import { runAxe, type AxeViolation } from './axe.js';
import { collectProblems, FIRST_ERROR_STATUS, hasProblems, withoutKnown, type PageProblems } from './page_problems.js';
import { openPage, PAGE_TIMEOUT_MS, stopMotion, waitForAnimations, waitUntilSettled } from './page_visit.js';
import { guardRequests } from './request_guard.js';
import type { Session } from './session.js';
import { runSteps, type Step, type StepOutcome } from './steps.js';

export type WidthAudit = {
  config: ProjectConfig;
  url: string;
  width: number;
  screenshotPath: string;
  steps?: Step[];
  session?: Session;
  mask: string[];
  knownAxeKeys?: Set<string>;
};
export type WidthResult = PageProblems & {
  width: number;
  ok: boolean;
  status: number | null;
  screenshot: string;
  axe: AxeViolation[];
  axeKnown?: number;
  ignored?: number;
  overflowX: boolean;
  flaky?: boolean;
  steps?: StepOutcome;
  changedRatio?: number;
  diffImage?: string;
  changed?: boolean;
  baseline?: string;
  error?: string;
};
export type AuditedWidth = { result: WidthResult; axeKeys: string[] };

const VIEWPORT_HEIGHT = 900;
const STEPS_TIMEOUT_MS = 180_000;
const ERROR_LENGTH = 200;

export const hasLoaded = ({ error, steps, status }: WidthResult) =>
  !error && !steps?.failed && status !== null && status < FIRST_ERROR_STATUS;

const isClean = (result: WidthResult) =>
  hasLoaded(result) && !hasProblems(result) && result.axe.length === 0 && !result.overflowX;

function openContext(browser: Browser, { config, width, steps, session }: WidthAudit): Promise<BrowserContext> {
  return browser.newContext({
    viewport: { width, height: VIEWPORT_HEIGHT },
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: config.ignoreHttpsErrors === true,
    reducedMotion: steps ? 'no-preference' : 'reduce',
    storageState: session,
  });
}

async function auditAccessibility(page: Page, audited: AuditedWidth, knownKeys?: Set<string>): Promise<void> {
  try {
    const { newViolations, keys } = await runAxe(page, knownKeys);
    audited.axeKeys = keys;
    audited.result.axe = newViolations;
    if (knownKeys) audited.result.axeKnown = keys.filter((key) => knownKeys.has(key)).length;
  } catch (error) {
    audited.result.error = `axe failed: ${messageOf(error)}`.slice(0, ERROR_LENGTH);
  }
}

/** Fills in the result as it goes, so a timeout still reports what was found. */
async function inspectPage(context: BrowserContext, audit: WidthAudit, audited: AuditedWidth): Promise<void> {
  const { url, steps, screenshotPath, knownAxeKeys } = audit;
  const { result } = audited;
  context.setDefaultTimeout(PAGE_TIMEOUT_MS);
  await guardRequests(context);
  const page = await context.newPage();
  collectProblems(page, result);
  const response = await openPage(page, url);
  result.status = response?.status() ?? null;
  await waitUntilSettled(page);
  if (steps) {
    result.steps = await runSteps(page, steps);
    await waitForAnimations(page);
  } else {
    await stopMotion(page);
  }
  result.overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await auditAccessibility(page, audited, knownAxeKeys);
  await page.screenshot({
    path: screenshotPath,
    fullPage: !steps,
    animations: 'disabled',
    caret: 'hide',
    mask: audit.mask.map((selector) => page.locator(selector)),
    scale: 'css',
  });
}

async function withTimeout(work: Promise<void>, timeoutMs: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeLimit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${timeoutMs / 1000}s`)), timeoutMs);
  });
  await Promise.race([work, timeLimit]).finally(() => clearTimeout(timer));
}

/** Opens the page at one width and reports everything that is wrong with it. */
export async function auditWidth(browser: Browser, audit: WidthAudit): Promise<AuditedWidth> {
  const audited: AuditedWidth = {
    axeKeys: [],
    result: {
      width: audit.width, ok: false, status: null, screenshot: audit.screenshotPath,
      consoleErrors: [], pageErrors: [], failedRequests: [], axe: [], overflowX: false,
    },
  };
  const context = await openContext(browser, audit);
  try {
    await withTimeout(inspectPage(context, audit, audited), audit.steps ? STEPS_TIMEOUT_MS : PAGE_TIMEOUT_MS);
  } catch (error) {
    if (error instanceof UnreachableError) throw error;
    audited.result.error = messageOf(error).slice(0, ERROR_LENGTH);
  } finally {
    await context.close().catch(() => undefined);
  }
  const result = { ...audited.result, ...withoutKnown(audited.result, audit.config.ignoreErrors ?? []) };
  return { axeKeys: audited.axeKeys, result: { ...result, ok: isClean(result) } };
}
