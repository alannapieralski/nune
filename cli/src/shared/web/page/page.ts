import { mkdirSync, rmSync } from 'node:fs';
import type { Browser } from 'playwright-core';
import { compareWithBaseline, isMissingBaseline, readKnownAxeKeys, saveBaseline } from '../audit/baseline.js';
import { launchBrowser } from '../session/browser.js';
import { closeQuietly } from '../session/close.js';
import { logIn, type Session } from '../session/session.js';
import type { AuditedWidth } from './inspect_page.js';
import { captureFolder, filesFor, type WidthFiles } from './page_files.js';
import { shortenProblems } from './page_problems.js';
import type { PageMode, PageRequest } from './page_request.js';
import { auditWidth } from './width_audit.js';
import type { WidthResult } from './width_result.js';

const VIOLATIONS_KEPT = 5;

/** The accessibility problems the baseline already had, which only matter when comparing. */
function knownAxeKeysFor(mode: PageMode, files: WidthFiles): Set<string> | undefined {
  if (mode !== 'compare') {
    return undefined;
  }

  return readKnownAxeKeys(files);
}

/** Removes the last run's screenshot, so it cannot pass for this one. A baseline is kept. */
function removeStaleScreenshot(mode: PageMode, { screenshot }: WidthFiles): void {
  if (mode === 'baseline') {
    return;
  }

  rmSync(screenshot, {
    force: true,
  });
}

function masksFor({ project: { config }, mask }: PageRequest): string[] {
  const configuredMasks = config.mask ?? [];
  const requestedMasks = mask ?? [];

  return [...configuredMasks, ...requestedMasks];
}

function applyMode(audited: AuditedWidth, request: PageRequest, files: WidthFiles): WidthResult {
  const { mode, tolerance, project: { config } } = request;

  if (mode === 'compare') {
    return compareWithBaseline(audited.result, files, tolerance ?? config.tolerance);
  }

  if (mode === 'baseline') {
    return saveBaseline(audited, files);
  }

  return audited.result;
}

async function auditOnce(browser: Browser, request: PageRequest, width: number, session?: Session) {
  const { project: { config }, mode, steps, target } = request;
  const files = filesFor(request, width);

  removeStaleScreenshot(mode, files);

  const audited = await auditWidth(browser, {
    config,
    url: target.url,
    width,
    screenshotPath: files.screenshot,
    steps: steps?.list,
    session,
    mask: masksFor(request),
    knownAxeKeys: knownAxeKeysFor(mode, files),
  });

  return applyMode(audited, request, files);
}

async function retryOnce(audit: () => Promise<WidthResult>): Promise<WidthResult> {
  const first = await audit();

  if (first.ok || isMissingBaseline(first)) {
    return first;
  }

  const second = await audit();

  if (second.ok) {
    return {
      ...second,
      flaky: true,
    };
  }

  return second;
}

function shorten(result: WidthResult): WidthResult {
  const axe = result.axe.slice(0, VIOLATIONS_KEPT);

  return {
    ...result,
    ...shortenProblems(result),
    axe,
  };
}

/** Logs in once for all widths, when the page is to be seen as a user. */
async function openSession(browser: Browser, request: PageRequest): Promise<Session | undefined> {
  const { site, project, runDir, user } = request;

  if (!user) {
    return undefined;
  }

  return logIn(browser, {
    project,
    runDir,
    user,
    site,
  });
}

async function auditAllWidths(browser: Browser, request: PageRequest): Promise<WidthResult[]> {
  const session = await openSession(browser, request);
  const results: WidthResult[] = [];

  for (const width of request.widths) {
    const result = await retryOnce(() => auditOnce(browser, request, width, session));

    results.push(result);
  }

  return results;
}

/** Audits a page at each width. A width that fails is tried once more. */
async function runPage(request: PageRequest): Promise<WidthResult[]> {
  mkdirSync(captureFolder(request), {
    recursive: true,
  });

  const browser = await launchBrowser(request.project.config);

  try {
    const results = await auditAllWidths(browser, request);

    return results.map(shorten);
  } finally {
    await closeQuietly(browser);
  }
}

export {
  runPage,
};
