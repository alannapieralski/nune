import { listFlag, textFlag } from '../../../canon/core/args.js';
import type { Command, CommandInput, CommandOutcome } from '../../../canon/core/command.js';
import { EXIT, UsageError } from '../../../canon/core/errors.js';
import { runPage } from '../page/page.js';
import { failureReasons } from '../page/failure_reasons.js';
import type { PageMode, PageRequest } from '../page/page_request.js';
import { resolveTarget } from '../page/target.js';
import { isClean, type WidthResult } from '../page/width_result.js';
import { failuresIn } from '../../../canon/commands/command_input.js';
import type { WebSite } from '../web_site.js';
import { readMode, readSteps, readTolerance, readWidths } from './page_flags.js';

const PAGE_ARGUMENTS = 'page <name, /path or @fixture> [--full] [--widths 375,1280] [--baseline | --compare] [--steps file.yml] [--as user] [--mask "a,b"] [--tolerance 0.001] [--ac id]';
const PAGE_USAGE = `nune ${PAGE_ARGUMENTS}`;
const PAGE_FLAGS_WITH_VALUE = ['widths', 'ac', 'steps', 'as', 'mask', 'tolerance'];

const VERBS: Record<PageMode, string> = {
  check: 'Checked',
  baseline: 'Baseline saved',
  compare: 'Compared',
};

function baselineVerdict(results: WidthResult[]): string {
  const withProblems = results.filter((result) => !isClean(result));

  if (withProblems.length === 0) {
    return 'no problems';
  }

  const widths = withProblems.map(({ width }) => width).join(', ');

  return `loaded, but already has problems at ${widths}px: ${failureReasons(withProblems)}`;
}

function verdictOf(results: WidthResult[], mode: PageMode): string {
  const failed = failuresIn(results);

  if (failed.length === 0 && mode === 'baseline') {
    return baselineVerdict(results);
  }

  if (failed.length === 0) {
    return 'all passed';
  }

  return `${failed.length} of ${results.length} widths failed: ${failureReasons(failed)}`;
}

function summarise(results: WidthResult[], { mode, target }: PageRequest, criterion?: string): string {
  let prefix = '';

  if (criterion !== undefined) {
    prefix = `[${criterion}] `;
  }

  let flakyNote = '';

  if (results.some(({ flaky }) => flaky)) {
    flakyNote = ' (flaky on first try)';
  }

  const widths = results.map(({ width }) => width).join(', ');

  return `${prefix}${VERBS[mode]} ${target.label} at ${widths}px: ${verdictOf(results, mode)}${flakyNote}.`;
}

function suggestNext(results: WidthResult[], mode: PageMode): string {
  const failed = failuresIn(results);
  const stepFailures = failed.map(({ steps }) => steps?.failed);
  const failedStep = stepFailures.find((failure) => failure !== undefined);

  if (failedStep) {
    return `Step ${failedStep.step} failed: ${failedStep.error}`;
  }

  if (failed.length > 0) {
    return 'Open the failing screenshot or diffImage, fix, rerun.';
  }

  if (mode === 'baseline') {
    return 'Make the change, then rerun with --compare.';
  }

  return 'No action needed.';
}

function readRequest({ project, reportDir, args: [name], flags }: CommandInput, site: WebSite): PageRequest {
  if (!name) {
    throw new UsageError(`Usage: ${PAGE_USAGE}`);
  }

  return {
    site,
    project,
    runDir: reportDir,
    mode: readMode(flags),
    target: resolveTarget(name, {
      config: project.config,
      runDir: reportDir,
      site,
    }),
    steps: readSteps(flags, reportDir),
    tolerance: readTolerance(flags),
    widths: readWidths(flags, project.config),
    user: textFlag(flags, 'as'),
    mask: listFlag(flags, 'mask'),
  };
}

/** The page command for a stack's sites. */
function createPageCommand(site: WebSite): Command {
  return async function page(input) {
    const request = readRequest(input, site);
    const results = await runPage(request);
    let exitCode: CommandOutcome['exitCode'] = EXIT.ok;

    if (failuresIn(results).length > 0) {
      exitCode = EXIT.failed;
    }

    const summary = summarise(results, request, textFlag(input.flags, 'ac'));

    return {
      exitCode,
      summary,
      results,
      next: suggestNext(results, request.mode),
    };
  };
}

export {
  createPageCommand,
  PAGE_ARGUMENTS,
  PAGE_FLAGS_WITH_VALUE,
};
