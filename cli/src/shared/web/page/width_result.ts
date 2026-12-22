import type { AxeViolation } from '../audit/axe.js';
import type { StepOutcome } from '../steps/steps.js';
import { FIRST_ERROR_STATUS, hasProblems, type PageProblems } from './page_problems.js';

type WidthResult = PageProblems & {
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

function emptyResult(width: number, screenshot: string): WidthResult {
  return {
    width,
    ok: false,
    status: null,
    screenshot,
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    axe: [],
    overflowX: false,
  };
}

function hasLoaded({ error, steps, status }: WidthResult): boolean {
  if (error || steps?.failed) {
    return false;
  }

  return status !== null && status < FIRST_ERROR_STATUS;
}

function isClean(result: WidthResult): boolean {
  return hasLoaded(result) && !hasProblems(result) && result.axe.length === 0 && !result.overflowX;
}

export {
  emptyResult,
  hasLoaded,
  isClean,
  type WidthResult,
};
