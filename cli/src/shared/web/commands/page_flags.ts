import { existsSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { textFlag, type Flags } from '../../../canon/core/args.js';
import { UsageError } from '../../../canon/core/errors.js';
import type { ProjectConfig } from '../../../canon/core/project/config_types.js';
import { DEFAULT_FULL_WIDTHS, DEFAULT_WIDTHS } from '../../../canon/core/project/defaults.js';
import type { PageMode, PageRequest } from '../page/page_request.js';
import { isViewportSide, MAX_SIDE, MIN_SIDE } from '../page/viewport.js';
import { parseSteps } from '../steps/steps.js';
import { readInputFile } from '../../../canon/commands/command_input.js';

function readMode(flags: Flags): PageMode {
  if (flags.baseline && flags.compare) {
    throw new UsageError('Use either --baseline or --compare, not both.');
  }

  if (flags.baseline === true) {
    return 'baseline';
  }

  if (flags.compare === true) {
    return 'compare';
  }

  return 'check';
}

function configuredWidths(flags: Flags, { widths }: ProjectConfig): number[] {
  if (flags.full === true) {
    return widths?.full ?? DEFAULT_FULL_WIDTHS;
  }

  return widths?.default ?? DEFAULT_WIDTHS;
}

function readWidths(flags: Flags, config: ProjectConfig): number[] {
  const requested = textFlag(flags, 'widths')?.split(',');

  if (!requested) {
    return configuredWidths(flags, config);
  }

  const widths = requested.map((width) => parseInt(width, 10));

  if (widths.every(isViewportSide)) {
    return widths;
  }

  throw new UsageError(`--widths needs numbers between ${MIN_SIDE} and ${MAX_SIDE}, e.g. 375,1280`);
}

function readTolerance(flags: Flags): number | undefined {
  const text = textFlag(flags, 'tolerance');

  if (text === undefined) {
    return undefined;
  }

  const tolerance = Number(text);

  if (tolerance >= 0 && tolerance < 1) {
    return tolerance;
  }

  throw new UsageError('--tolerance is a share of pixels between 0 and 1, e.g. 0.005');
}

/** Reads the steps file from the current folder, else from the run folder. */
function readSteps(flags: Flags, runDir: string): PageRequest['steps'] {
  const fileName = textFlag(flags, 'steps');

  if (fileName === undefined) {
    return undefined;
  }

  let path = resolve(process.cwd(), fileName);

  if (!existsSync(path)) {
    path = join(runDir, fileName);
  }

  const list = parseSteps(readInputFile(path, 'steps'));

  return {
    name: basename(path, extname(path)),
    list,
  };
}

export {
  readMode,
  readSteps,
  readTolerance,
  readWidths,
};
