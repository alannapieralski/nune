import { join } from 'node:path';
import type { PageRequest } from './page_request.js';
import { slug, targetSlug } from './target.js';

type WidthFiles = {
  screenshot: string;
  baseline: string;
  baselineAxe: string;
  diff: string;
};

const BASELINE_FOLDER = 'baseline';
const SCREENSHOT_FOLDER = 'screens';
const DIFF_FOLDER = 'diff';

function captureFolder({ runDir, mode }: PageRequest): string {
  if (mode === 'baseline') {
    return join(runDir, BASELINE_FOLDER);
  }

  return join(runDir, SCREENSHOT_FOLDER);
}

function filesFor(request: PageRequest, width: number): WidthFiles {
  const { runDir, target, steps, user } = request;
  let userPart: string | undefined;

  if (user) {
    userPart = `as-${slug(user)}`;
  }

  const nameParts = [targetSlug(target), steps?.name, userPart];
  const name = `${nameParts.filter(Boolean).join('--')}-${width}`;

  return {
    baseline: join(runDir, BASELINE_FOLDER, `${name}.png`),
    screenshot: join(captureFolder(request), `${name}.png`),
    baselineAxe: join(runDir, BASELINE_FOLDER, `${name}.axe.json`),
    diff: join(runDir, DIFF_FOLDER, `${name}.png`),
  };
}

export {
  captureFolder,
  filesFor,
  type WidthFiles,
};
