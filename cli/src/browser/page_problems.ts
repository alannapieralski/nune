import type { Page } from 'playwright-core';
import { hostOf, isAnalyticsHost } from '../core/guard.js';

export type PageProblems = { consoleErrors: string[]; pageErrors: string[]; failedRequests: string[] };

export const FIRST_ERROR_STATUS = 400;
const PROBLEMS_KEPT = 5;
const PROBLEM_LENGTH = 200;
const FAILED_RESOURCE = /^Failed to load resource/i;
const CANCELLED_REQUEST = /ERR_ABORTED/;

const isAnalyticsUrl = (url: string) => isAnalyticsHost(hostOf(url));

/** Adds each problem to the lists while the page runs. */
export function collectProblems(page: Page, { consoleErrors, pageErrors, failedRequests }: PageProblems): void {
  page.on('console', (message) => {
    const isAlsoFailedRequest = FAILED_RESOURCE.test(message.text());
    if (message.type() === 'error' && !isAlsoFailedRequest) consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => {
    pageErrors.push(String(error.message ?? error));
  });
  page.on('response', (response) => {
    if (response.status() < FIRST_ERROR_STATUS || isAnalyticsUrl(response.url())) return;
    failedRequests.push(`${response.status()} ${response.request().method()} ${response.url()}`);
  });
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText ?? 'failed';
    if (isAnalyticsUrl(request.url()) || CANCELLED_REQUEST.test(reason)) return;
    failedRequests.push(`${reason} ${request.method()} ${request.url()}`);
  });
}

const mapProblems = (problems: PageProblems, change: (list: string[]) => string[]): PageProblems => ({
  consoleErrors: change(problems.consoleErrors),
  pageErrors: change(problems.pageErrors),
  failedRequests: change(problems.failedRequests),
});

const countProblems = ({ consoleErrors, pageErrors, failedRequests }: PageProblems) =>
  consoleErrors.length + pageErrors.length + failedRequests.length;

export const hasProblems = (problems: PageProblems) => countProblems(problems) > 0;

/** Leaves out problems that contain a known text, and counts them. */
export function withoutKnown(problems: PageProblems, knownTexts: string[]): PageProblems & { ignored?: number } {
  const isKnown = (problem: string) => knownTexts.some((text) => problem.includes(text));
  const kept = mapProblems(problems, (list) => list.filter((problem) => !isKnown(problem)));
  const ignored = countProblems(problems) - countProblems(kept);
  return ignored > 0 ? { ...kept, ignored } : kept;
}

export const shortenProblems = (problems: PageProblems) =>
  mapProblems(problems, (list) => list.slice(0, PROBLEMS_KEPT).map((problem) => problem.slice(0, PROBLEM_LENGTH)));
