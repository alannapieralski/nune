import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DEFAULT_TOLERANCE } from '../../../canon/core/project/defaults.js';
import type { AuditedWidth } from '../page/inspect_page.js';
import type { WidthFiles } from '../page/page_files.js';
import { hasLoaded, type WidthResult } from '../page/width_result.js';
import { diffScreenshots } from './screenshot_diff.js';

const RATIO_PRECISION = 1e6;
const NO_BASELINE = 'No baseline at';

function roundRatio(ratio: number): number {
  return Math.round(ratio * RATIO_PRECISION) / RATIO_PRECISION;
}

function readKnownAxeKeys({ baselineAxe }: WidthFiles): Set<string> | undefined {
  if (!existsSync(baselineAxe)) {
    return undefined;
  }

  return new Set<string>(JSON.parse(readFileSync(baselineAxe, 'utf8')));
}

function saveBaseline({ result, axeKeys }: AuditedWidth, { baselineAxe }: WidthFiles): WidthResult {
  writeFileSync(baselineAxe, JSON.stringify(axeKeys));

  return {
    ...result,
    ok: hasLoaded(result),
  };
}

function isMissingBaseline({ error }: WidthResult): boolean {
  return error?.startsWith(NO_BASELINE) === true;
}

function compareWithBaseline(result: WidthResult, files: WidthFiles, tolerance = DEFAULT_TOLERANCE): WidthResult {
  if (!existsSync(files.baseline)) {
    return {
      ...result,
      ok: false,
      error: `${NO_BASELINE} ${files.baseline}. Run with --baseline first.`,
    };
  }

  if (!existsSync(files.screenshot)) {
    return result;
  }

  mkdirSync(dirname(files.diff), {
    recursive: true,
  });

  const ratio = diffScreenshots(files.baseline, files.screenshot, files.diff);
  const hasChanged = ratio > tolerance;

  const compared: WidthResult = {
    ...result,
    ok: result.ok && !hasChanged,
    baseline: files.baseline,
    changedRatio: roundRatio(ratio),
    changed: hasChanged,
  };

  if (ratio > 0) {
    compared.diffImage = files.diff;
  }

  return compared;
}

export {
  compareWithBaseline,
  isMissingBaseline,
  readKnownAxeKeys,
  saveBaseline,
};
