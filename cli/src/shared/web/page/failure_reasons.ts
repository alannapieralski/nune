import { FIRST_ERROR_STATUS } from './page_problems.js';
import type { WidthResult } from './width_result.js';

const MISSING_IMAGE = /^404 GET \S+\.(?:avif|gif|jpe?g|png|svg|webp)\b/i;

function requestReasons({ failedRequests }: WidthResult): string[] {
  return failedRequests.map((request) => {
    if (MISSING_IMAGE.test(request)) {
      return 'missing images';
    }

    return 'failed requests';
  });
}

function reasonsAt(result: WidthResult): string[] {
  const { status, steps, axe, consoleErrors, pageErrors, overflowX, changed, error } = result;

  if (error) {
    return [error];
  }

  if (status !== null && status >= FIRST_ERROR_STATUS) {
    return [`status ${status}`];
  }

  const accessibilityRules = axe.map(({ id }) => id).join(' and ');

  const possibleReasons = [
    [steps?.failed !== undefined, `step ${steps?.failed?.step}`],
    [overflowX, 'sideways scroll'],
    [changed === true, 'differs from the baseline'],
    [axe.length > 0, `accessibility (${accessibilityRules})`],
    [consoleErrors.length > 0, 'console errors'],
    [pageErrors.length > 0, 'page errors'],
  ] as const;

  const found = possibleReasons.filter(([isFound]) => isFound).map(([, reason]) => reason);

  return [...found, ...requestReasons(result)];
}

/** Why the page failed at any of the widths, each reason once. */
function failureReasons(results: WidthResult[]): string {
  const reasons = new Set(results.flatMap(reasonsAt));

  return [...reasons].join(', ');
}

export {
  failureReasons,
};
