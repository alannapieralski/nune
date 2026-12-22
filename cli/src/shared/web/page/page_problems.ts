import type { ConsoleMessage, Page, Request, Response } from 'playwright-core';
import { hostOf, isAnalyticsHost } from '../../../canon/core/guard.js';

type PageProblems = {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
};

const FIRST_ERROR_STATUS = 400;
const PROBLEMS_KEPT = 5;
const PROBLEM_LENGTH = 200;
const FAILED_RESOURCE = /^Failed to load resource/i;
const CANCELLED_REQUEST = /ERR_ABORTED/;

function isAnalyticsUrl(url: string): boolean {
  return isAnalyticsHost(hostOf(url));
}

function collectConsoleError(message: ConsoleMessage, { consoleErrors }: PageProblems): void {
  const isAlsoFailedRequest = FAILED_RESOURCE.test(message.text());

  if (message.type() === 'error' && !isAlsoFailedRequest) {
    consoleErrors.push(message.text());
  }
}

function collectErrorResponse(response: Response, { failedRequests }: PageProblems): void {
  if (response.status() < FIRST_ERROR_STATUS || isAnalyticsUrl(response.url())) {
    return;
  }

  failedRequests.push(`${response.status()} ${response.request().method()} ${response.url()}`);
}

function collectFailedRequest(request: Request, { failedRequests }: PageProblems): void {
  const reason = request.failure()?.errorText ?? 'failed';

  if (isAnalyticsUrl(request.url()) || CANCELLED_REQUEST.test(reason)) {
    return;
  }

  failedRequests.push(`${reason} ${request.method()} ${request.url()}`);
}

/** Adds each problem to the lists while the page runs. */
function collectProblems(page: Page, problems: PageProblems): void {
  page.on('console', (message) => collectConsoleError(message, problems));

  page.on('pageerror', (error) => {
    problems.pageErrors.push(String(error.message ?? error));
  });

  page.on('response', (response) => collectErrorResponse(response, problems));
  page.on('requestfailed', (request) => collectFailedRequest(request, problems));
}

function mapProblems(problems: PageProblems, change: (list: string[]) => string[]): PageProblems {
  return {
    consoleErrors: change(problems.consoleErrors),
    pageErrors: change(problems.pageErrors),
    failedRequests: change(problems.failedRequests),
  };
}

function countProblems({ consoleErrors, pageErrors, failedRequests }: PageProblems): number {
  return consoleErrors.length + pageErrors.length + failedRequests.length;
}

function hasProblems(problems: PageProblems): boolean {
  return countProblems(problems) > 0;
}

/** Leaves out problems that contain a known text, and counts them. */
function withoutKnown(problems: PageProblems, knownTexts: string[]): PageProblems & {
  ignored?: number;
} {
  function isUnknown(problem: string): boolean {
    return !knownTexts.some((text) => problem.includes(text));
  }

  const kept = mapProblems(problems, (list) => list.filter(isUnknown));
  const ignored = countProblems(problems) - countProblems(kept);

  if (ignored > 0) {
    return {
      ...kept,
      ignored,
    };
  }

  return kept;
}

function shortenProblems(problems: PageProblems): PageProblems {
  return mapProblems(problems, (list) => {
    const keptProblems = list.slice(0, PROBLEMS_KEPT);

    return keptProblems.map((problem) => problem.slice(0, PROBLEM_LENGTH));
  });
}

export {
  collectProblems,
  FIRST_ERROR_STATUS,
  hasProblems,
  shortenProblems,
  withoutKnown,
  type PageProblems,
};
