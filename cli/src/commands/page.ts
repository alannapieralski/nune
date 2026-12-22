import { existsSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { runPage, type PageMode, type PageRequest } from '../browser/page.js';
import { parseSteps } from '../browser/steps.js';
import { resolveTarget } from '../browser/target.js';
import { isViewportSide } from '../browser/viewport.js';
import type { WidthResult } from '../browser/width_audit.js';
import { listFlag, textFlag, type Flags } from '../core/args.js';
import type { ProjectConfig } from '../core/config.js';
import { EXIT, UsageError } from '../core/errors.js';
import { readInputFile, failuresIn, type Command } from './command.js';
import { PAGE_USAGE } from './usage.js';

const DEFAULT_WIDTHS = [375, 1280];
const DEFAULT_FULL_WIDTHS = [375, 768, 1024, 1280, 1440];
const VERBS: Record<PageMode, string> = { check: 'Checked', baseline: 'Baseline saved', compare: 'Compared' };

function readMode(flags: Flags): PageMode {
  if (flags.baseline && flags.compare) throw new UsageError('Use either --baseline or --compare, not both.');
  if (flags.baseline === true) return 'baseline';
  return flags.compare === true ? 'compare' : 'check';
}

function readWidths(flags: Flags, { widths }: ProjectConfig): number[] {
  const requested = textFlag(flags, 'widths')?.split(',').map((width) => parseInt(width, 10));
  if (!requested) {
    return flags.full === true ? widths?.full ?? DEFAULT_FULL_WIDTHS : widths?.default ?? DEFAULT_WIDTHS;
  }
  if (requested.every(isViewportSide)) return requested;
  throw new UsageError('--widths needs numbers between 200 and 4000, e.g. 375,1280');
}

function readTolerance(flags: Flags): number | undefined {
  const text = textFlag(flags, 'tolerance');
  if (text === undefined) return undefined;
  const tolerance = Number(text);
  if (tolerance >= 0 && tolerance < 1) return tolerance;
  throw new UsageError('--tolerance is a share of pixels between 0 and 1, e.g. 0.005');
}

/** Reads the steps file from the current folder, else from the run folder. */
function readSteps(flags: Flags, runDir: string): PageRequest['steps'] {
  const fileName = textFlag(flags, 'steps');
  if (fileName === undefined) return undefined;
  const localPath = resolve(process.cwd(), fileName);
  const path = existsSync(localPath) ? localPath : join(runDir, fileName);
  return { name: basename(path, extname(path)), list: parseSteps(readInputFile(path, 'steps')) };
}

function summarise(results: WidthResult[], { mode, target }: PageRequest, criterion?: string): string {
  const failed = failuresIn(results);
  const prefix = criterion === undefined ? '' : `[${criterion}] `;
  const widths = results.map(({ width }) => width).join(', ');
  const verdict = failed.length > 0 ? `${failed.length} of ${results.length} widths failed` : 'all passed';
  const flakyNote = results.some(({ flaky }) => flaky) ? ' (flaky on first try)' : '';
  return `${prefix}${VERBS[mode]} ${target.label} at ${widths}px: ${verdict}${flakyNote}.`;
}

function suggestNext(results: WidthResult[], mode: PageMode): string {
  const failed = failuresIn(results);
  const failedStep = failed.find(({ steps }) => steps?.failed)?.steps?.failed;
  if (failedStep) return `Step ${failedStep.step} failed: ${failedStep.error}`;
  if (failed.length > 0) return 'Open the failing screenshot or diffImage, fix, rerun.';
  return mode === 'baseline' ? 'Make the change, then rerun with --compare.' : 'No action needed.';
}

export const page: Command = async ({ project, reportDir, args: [name], flags }) => {
  if (!name) throw new UsageError(`Usage: ${PAGE_USAGE}`);
  const request: PageRequest = {
    project,
    runDir: reportDir,
    mode: readMode(flags),
    target: resolveTarget(project.config, name, reportDir),
    steps: readSteps(flags, reportDir),
    tolerance: readTolerance(flags),
    widths: readWidths(flags, project.config),
    user: textFlag(flags, 'as'),
    mask: listFlag(flags, 'mask'),
  };
  const results = await runPage(request);
  return {
    exitCode: failuresIn(results).length > 0 ? EXIT.failed : EXIT.ok,
    summary: summarise(results, request, textFlag(flags, 'ac')),
    results,
    next: suggestNext(results, request.mode),
  };
};
