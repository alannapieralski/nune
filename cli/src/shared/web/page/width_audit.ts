import type { Browser, BrowserContext } from 'playwright-core';
import { messageOf, UnreachableError } from '../../../canon/core/errors.js';
import { MS_PER_SECOND } from '../../../canon/core/limits.js';
import { allowsAnyCertificate } from '../../../canon/core/project/config.js';
import type { ProjectConfig } from '../../../canon/core/project/config_types.js';
import { closeQuietly } from '../session/close.js';
import type { Session } from '../session/session.js';
import { AUDIT_ERROR_LENGTH, inspectPage, type AuditedWidth, type Inspection } from './inspect_page.js';
import { withoutKnown } from './page_problems.js';
import { PAGE_TIMEOUT_MS } from './page_visit.js';
import { emptyResult, isClean, type WidthResult } from './width_result.js';

type WidthAudit = Inspection & {
  config: ProjectConfig;
  width: number;
  session?: Session;
};

const VIEWPORT_HEIGHT = 900;
const STEPS_TIMEOUT_MS = 180_000;

function openContext(browser: Browser, { config, width, steps, session }: WidthAudit): Promise<BrowserContext> {
  let reducedMotion: 'no-preference' | 'reduce' = 'reduce';

  if (steps) {
    reducedMotion = 'no-preference';
  }

  return browser.newContext({
    viewport: {
      width,
      height: VIEWPORT_HEIGHT,
    },
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: allowsAnyCertificate(config),
    reducedMotion,
    storageState: session,
  });
}

async function withTimeout(work: Promise<void>, timeoutMs: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;

  const timeLimit = new Promise<never>((_, reject) => {
    const timeoutError = new Error(`Timed out after ${timeoutMs / MS_PER_SECOND}s`);

    timer = setTimeout(() => reject(timeoutError), timeoutMs);
  });

  await Promise.race([work, timeLimit]).finally(() => clearTimeout(timer));
}

function timeoutFor({ steps }: WidthAudit): number {
  if (steps) {
    return STEPS_TIMEOUT_MS;
  }

  return PAGE_TIMEOUT_MS;
}

function finaliseResult({ result }: AuditedWidth, { config }: WidthAudit): WidthResult {
  const remainingProblems = withoutKnown(result, config.ignoreErrors ?? []);

  const filtered = {
    ...result,
    ...remainingProblems,
  };

  return {
    ...filtered,
    ok: isClean(filtered),
  };
}

/** Opens the page at one width and reports everything that is wrong with it. */
async function auditWidth(browser: Browser, audit: WidthAudit): Promise<AuditedWidth> {
  const audited: AuditedWidth = {
    axeKeys: [],
    result: emptyResult(audit.width, audit.screenshotPath),
  };

  const context = await openContext(browser, audit);

  try {
    await withTimeout(inspectPage(context, audit, audited), timeoutFor(audit));
  } catch (error) {
    if (error instanceof UnreachableError) {
      throw error;
    }

    audited.result.error = messageOf(error).slice(0, AUDIT_ERROR_LENGTH);
  } finally {
    await closeQuietly(context);
  }

  return {
    axeKeys: audited.axeKeys,
    result: finaliseResult(audited, audit),
  };
}

export {
  auditWidth,
};
