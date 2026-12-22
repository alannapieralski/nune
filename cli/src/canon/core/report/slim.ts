import { isRecord } from '../data/record.js';

const ERRORS_KEPT = 2;
const PROBLEM_LISTS = new Set(['errors', 'axe', 'failedRequests', 'consoleErrors', 'pageErrors']);

const SLIM = {
  withoutOutput: 1,
  withFewErrors: 2,
  withoutProblems: 3,
} as const;

type SlimLevel = (typeof SLIM)[keyof typeof SLIM];

function isLeftOut(key: string, level: SlimLevel): boolean {
  if (key === 'output') {
    return true;
  }

  return level >= SLIM.withoutProblems && PROBLEM_LISTS.has(key);
}

function slimChild(key: string, child: unknown, level: SlimLevel): unknown {
  const hasFewErrors = level >= SLIM.withFewErrors && key === 'errors' && Array.isArray(child);

  if (hasFewErrors) {
    return child.slice(0, ERRORS_KEPT);
  }

  return slim(child, level);
}

/** Leaves out the least useful parts of a result. Each level also does what the ones below it do. */
function slim(value: unknown, level: SlimLevel): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => slim(item, level));
  }

  if (!isRecord(value)) {
    return value;
  }

  const slimmed: Record<string, unknown> = {};

  for (const [key, child] of Object.entries(value)) {
    if (!isLeftOut(key, level)) {
      slimmed[key] = slimChild(key, child, level);
    }
  }

  return slimmed;
}

export {
  slim,
  SLIM,
};
