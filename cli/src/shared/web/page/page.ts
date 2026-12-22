import { mkdirSync, rmSync } from 'node:fs';
import type { Browser } from 'playwright-core';
import { compareWithBaseline, isMissingBaseline, readKnownAxeKeys, saveBaseline } from '../audit/baseline.js';
import { launchBrowser } from '../session/browser.js';
import { closeQuietly } from '../session/close.js';
import { logIn, type Session } from '../session/session.js';
import { captureFolder, filesFor } from './page_files.js';
import { shortenProblems } from './page_problems.js';
import type { PageRequest } from './page_request.js';
import { auditWidth } from './width_audit.js';
import type { WidthResult } from './width_result.js';

const VIOLATIONS_KEPT = 5;

async function auditOnce(browser: Browser, request: PageRequest, width: number, session?: Session) {
  const { project: { config }, mode, steps, target } = request;
  const files = filesFor(request, width);
  let knownAxeKeys: Set<string> | undefined;

  if (mode === 'compare') {
    knownAxeKeys = readKnownAxeKeys(files);
  }

  if (mode !== 'baseline') {
    rmSync(files.screenshot, {
      force: true,
    });
  }

  const audited = await auditWidth(browser, {
    config,
    url: target.url,
    width,
    screenshotPath: files.screenshot,
    steps: steps?.list,
    session,
    mask: [...(config.mask ?? []), ...(request.mask ?? [])],
    knownAxeKeys,
  });

  if (mode === 'compare') {
    return compareWithBaseline(audited.result, files, request.tolerance ?? config.tolerance);
  }

  if (mode === 'baseline') {
    return saveBaseline(audited, files);
  }

  return audited.result;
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

async function auditAllWidths(browser: Browser, request: PageRequest): Promise<WidthResult[]> {
  const { site, project, user, widths } = request;
  let session: Session | undefined;

  if (user) {
    session = await logIn(browser, {
      project,
      user,
      site,
    });
  }

  const results: WidthResult[] = [];

  for (const width of widths) {
    results.push(await retryOnce(() => auditOnce(browser, request, width, session)));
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
