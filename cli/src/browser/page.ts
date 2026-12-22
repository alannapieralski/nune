import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Browser } from 'playwright-core';
import type { Project } from '../core/config.js';
import { launchBrowser } from './browser.js';
import { shortenProblems } from './page_problems.js';
import { diffScreenshots } from './screenshot_diff.js';
import { logIn, type Session } from './session.js';
import type { Step } from './steps.js';
import { slug, targetSlug, type Target } from './target.js';
import { auditWidth, hasLoaded, type WidthResult } from './width_audit.js';

export type PageMode = 'check' | 'baseline' | 'compare';
export type PageRequest = {
  project: Project;
  runDir: string;
  target: Target;
  mode: PageMode;
  widths: number[];
  steps?: { name: string; list: Step[] };
  user?: string;
  mask?: string[];
  tolerance?: number;
};

type WidthFiles = { screenshot: string; baseline: string; baselineAxe: string; diff: string };

const DEFAULT_TOLERANCE = 0.001;
const RATIO_PRECISION = 1e6;
const VIOLATIONS_KEPT = 5;
const NO_BASELINE = 'No baseline at';

function filesFor({ runDir, target, mode, steps, user }: PageRequest, width: number): WidthFiles {
  const nameParts = [targetSlug(target), steps?.name, user && `as-${slug(user)}`];
  const name = `${nameParts.filter(Boolean).join('--')}-${width}`;
  const baseline = join(runDir, 'baseline', `${name}.png`);
  return {
    baseline,
    screenshot: mode === 'baseline' ? baseline : join(runDir, 'screens', `${name}.png`),
    baselineAxe: join(runDir, 'baseline', `${name}.axe.json`),
    diff: join(runDir, 'diff', `${name}.png`),
  };
}

function readKnownAxeKeys({ baselineAxe }: WidthFiles): Set<string> | undefined {
  if (!existsSync(baselineAxe)) return undefined;
  return new Set<string>(JSON.parse(readFileSync(baselineAxe, 'utf8')));
}

function compareWithBaseline(result: WidthResult, files: WidthFiles, tolerance: number): WidthResult {
  if (!existsSync(files.baseline)) {
    return { ...result, ok: false, error: `${NO_BASELINE} ${files.baseline}. Run with --baseline first.` };
  }
  mkdirSync(dirname(files.diff), { recursive: true });
  const ratio = diffScreenshots(files.baseline, files.screenshot, files.diff);
  const hasChanged = ratio > tolerance;
  return {
    ...result,
    ok: result.ok && !hasChanged,
    baseline: files.baseline,
    changedRatio: Math.round(ratio * RATIO_PRECISION) / RATIO_PRECISION,
    changed: hasChanged,
    ...(ratio > 0 ? { diffImage: files.diff } : {}),
  };
}

async function auditOnce(browser: Browser, request: PageRequest, width: number, session?: Session) {
  const { project: { config }, mode, steps, target } = request;
  const files = filesFor(request, width);
  const { result, axeKeys } = await auditWidth(browser, {
    config,
    url: target.url,
    width,
    screenshotPath: files.screenshot,
    steps: steps?.list,
    session,
    mask: [...(config.mask ?? []), ...(request.mask ?? [])],
    knownAxeKeys: mode === 'compare' ? readKnownAxeKeys(files) : undefined,
  });
  if (mode === 'compare') {
    return compareWithBaseline(result, files, request.tolerance ?? config.tolerance ?? DEFAULT_TOLERANCE);
  }
  if (mode === 'check') return result;
  writeFileSync(files.baselineAxe, JSON.stringify(axeKeys));
  return { ...result, ok: hasLoaded(result) };
}

async function retryOnce(audit: () => Promise<WidthResult>): Promise<WidthResult> {
  const first = await audit();
  if (first.ok || first.error?.startsWith(NO_BASELINE)) return first;
  const second = await audit();
  return second.ok ? { ...second, flaky: true } : second;
}

const shorten = (result: WidthResult): WidthResult => ({
  ...result,
  ...shortenProblems(result),
  axe: result.axe.slice(0, VIOLATIONS_KEPT),
});

/** Audits a page at each width. A width that fails is tried once more. */
export async function runPage(request: PageRequest): Promise<WidthResult[]> {
  const { project, mode, runDir, user, widths } = request;
  mkdirSync(join(runDir, mode === 'baseline' ? 'baseline' : 'screens'), { recursive: true });
  const browser = await launchBrowser(project.config);
  const results: WidthResult[] = [];
  try {
    const session = user ? await logIn(browser, project, user) : undefined;
    for (const width of widths) {
      results.push(await retryOnce(() => auditOnce(browser, request, width, session)));
    }
  } finally {
    await browser.close().catch(() => undefined);
  }
  return results.map(shorten);
}
