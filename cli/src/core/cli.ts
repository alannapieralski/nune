import { existsSync, readFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { parseArgs, UsageError } from './args.js';
import { HOUSE_RULES, lastLines, runChecks } from '../checks/check.js';
import { ConfigError, nuneHome, resolveProject } from './config.js';
import { exportConfig, runConfigCompare } from '../backends/drupal/configsync.js';
import { assertSafeDrush, checkEnv, drush, fixEnv } from '../backends/drupal/drupal.js';
import { createFixtures, parseFixtures, removeFixtures } from '../backends/drupal/fixtures.js';
import { GuardrailError } from './guard.js';
import { runInit } from './init.js';
import { capEnvelope, pretty, type Envelope } from './output.js';
import { resolveTarget, runPage, UnreachableError } from '../browser/page.js';
import { addStamp, readState, runDirFor, stageReport, startRun, stopRun, unmarkedStages } from './state.js';
import { parseSteps } from '../browser/steps.js';

const COMMANDS = ['start', 'stop', 'active', 'stage', 'times', 'check', 'page', 'env', 'seed', 'unseed', 'config', 'drush'];
const PAGE_USAGE = 'nune page <name, /path or @fixture> [--full] [--widths 375,1280] [--baseline | --compare] [--steps file.yml] [--as user] [--mask "a,b"] [--tolerance 0.001] [--ac id]';
const USAGE = `nune init | start <KEY> | stop [--keep-fixtures] | active | stage <name> | times | check [--changed] [--only a,b] | ${PAGE_USAGE.slice(5)} | env [--fix] | seed [file] | unseed | config [--baseline | --write] | drush <args>  (add --pretty for text)`;

function readInput(path: string, what: string): string {
  if (!existsSync(path)) throw new UsageError(`No ${what} file at ${path}.`);
  return readFileSync(path, 'utf8');
}

interface Out { exit: number; env: Envelope }

async function main(argv: string[]): Promise<{ text: string; exit: number }> {
  const isDrush = argv[0] === 'drush';
  const pr = !isDrush && argv.includes('--pretty');
  const { positional, flags } = isDrush ? { positional: argv, flags: {} as Record<string, string | boolean> } : parseArgs(argv.filter((a) => a !== '--pretty'));
  const cmd = positional[0] ?? '';
  let project: string | null = null;
  let ticket: string | null = null;
  let reportDir = join(nuneHome(), 'runs', '_unknown');
  const make = (exit: number, command: string, summary: string, results: unknown, next: string): Out => ({
    exit,
    env: { ok: exit === 0, command, project, ticket, summary, results, next },
  });
  let out: Out;
  try {
    out = await dispatch();
  } catch (e) {
    const msg = (e as Error).message;
    const exit = e instanceof GuardrailError ? 4 : e instanceof UnreachableError ? 3 : e instanceof UsageError || e instanceof ConfigError ? 2 : 2;
    const next = exit === 4 ? 'Use a local URL only.' : exit === 3 ? 'Start the local site, then rerun.' : /nune init/.test(msg) ? 'Run `nune init` in the repository.' : 'Fix the usage or config, then rerun.';
    out = make(exit, cmd || 'nune', msg, null, next);
    if (!(e instanceof UsageError || e instanceof ConfigError || e instanceof GuardrailError || e instanceof UnreachableError)) {
      out.env.summary = `Unexpected error: ${msg}`.slice(0, 300);
      out.exit = out.env.ok ? 0 : 1;
      out.exit = 1;
    }
  }
  out.env.ok = out.exit === 0;
  const text = pr ? pretty(out.env) : capEnvelope(out.env, reportDir);
  return { text, exit: out.exit };

  async function dispatch(): Promise<Out> {
    if (!cmd || cmd === 'help' || flags.help) throw new UsageError(`Usage: ${USAGE}`);
    if (cmd === 'init') {
      const r = runInit(process.cwd(), flags.name as string | undefined, flags.force === true);
      project = r.name;
      return make(0, 'init', `Wrote ${r.file} (type ${r.type}).`, r, 'Edit the file: set baseUrl and pages, then run `nune start <KEY>`.');
    }
    if (!COMMANDS.includes(cmd)) throw new UsageError(`Unknown command "${cmd}". ${USAGE}`);
    let m;
    try {
      m = resolveProject(process.cwd());
    } catch (e) {
      if (cmd === 'active' && e instanceof ConfigError) {
        return make(1, 'active', 'No project config matches this directory, so no run is active.', { active: false, ticket: null }, 'Run `nune init` to set up this repository.');
      }
      throw e;
    }
    const { config, repoRoot } = m;
    project = config.name;
    const st = readState(config.name);
    ticket = st?.ticket ?? null;
    reportDir = runDirFor(config.name);

    switch (cmd) {
      case 'start': {
        const key = positional[1];
        if (!key || !/^[A-Za-z0-9._-]+$/.test(key) || key === '.' || key === '..') throw new UsageError('Usage: nune start <KEY> (letters, digits, . _ -)');
        const s = startRun(config.name, key, repoRoot);
        ticket = key;
        reportDir = s.runDir;
        return make(0, 'start', `Run ${key} started for ${config.name}.`, { ticket: key, runDir: s.runDir }, 'Run `nune check --changed` as you work.');
      }
      case 'stop': {
        const cleanup = st && !flags['keep-fixtures'] ? removeFixtures(config, repoRoot, st.runDir) : { removed: 0, left: [], error: '' };
        const had = stopRun(config.name);
        const removed = cleanup.removed ? ` ${cleanup.removed} fixtures removed.` : '';
        if (cleanup.left.length) return make(1, 'stop', `Run stopped, but ${cleanup.left.length} fixtures are still on the site: ${cleanup.error}`, cleanup.left, `Run \`nune start ${st!.ticket}\`, then \`nune unseed\`.`);
        return make(0, 'stop', (had ? 'Run stopped.' : 'No active run.') + removed, { active: false, times: st ? stageReport(config.name, st.runDir) : [] }, 'Run `nune start <KEY>` for the next ticket.');
      }
      case 'active':
        return make(st ? 0 : 1, 'active', st ? `Run ${st.ticket} is active.` : 'No active run.', { active: !!st, ticket: st?.ticket ?? null }, st ? 'Continue the ticket.' : 'Run `nune start <KEY>`.');
      case 'stage': {
        const stage = positional[1];
        if (!st) throw new UsageError('No active run. Run `nune start <KEY>` first.');
        if (!stage || !/^[a-z0-9-]+$/.test(stage) || stage === 'stopped') throw new UsageError('Usage: nune stage <name> (lower case letters, digits and -)');
        const unmarked = stage === 'implement' ? unmarkedStages(st.runDir, ['context', 'research', 'plan', 'gate-1']) : [];
        addStamp(st.runDir, stage);
        const warning = unmarked.length ? ` Warning: ${unmarked.join(', ')} never marked, so their time is counted under another stage.` : '';
        return make(0, 'stage', `Stage ${stage} started.${warning}`, { stage, unmarked }, 'Carry on with the stage.');
      }
      case 'times': {
        const key = positional[1] ?? st?.ticket;
        if (!key || !/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(key)) throw new UsageError('Usage: nune times [KEY], or start a run first.');
        const times = stageReport(config.name, join(nuneHome(), 'runs', config.name, key));
        const total = Math.round(times.reduce((sum, t) => sum + t.minutes, 0));
        return make(0, 'times', times.length ? `${key} took ${total} minutes over ${times.length} stages, waiting included.` : `No times recorded for ${key}.`, times, 'gate-1 and gate-2 are time spent waiting for you.');
      }
      case 'env': {
        if (flags.fix) fixEnv(config, repoRoot, reportDir);
        const results = await checkEnv(config, repoRoot);
        const bad = results.filter((r) => !r.ok);
        const siteDown = bad.some((b) => b.name === 'site' || b.name === 'drush');
        return make(siteDown ? 3 : bad.length ? 1 : 0, 'env', bad.length ? `Not ready: ${bad.map((b) => `${b.name} (${b.detail})`).join('; ')}`.slice(0, 600) : 'The local site is ready.', results, bad[0]?.fix ?? 'Start the work.');
      }
      case 'seed': {
        if (!st) throw new UsageError('No active run. Run `nune start <KEY>` first, so the fixtures can be removed again.');
        const file = positional[1] ? resolve(process.cwd(), positional[1]) : join(st.runDir, 'fixtures.yml');
        const records = createFixtures(config, repoRoot, st.runDir, parseFixtures(readInput(file, 'fixture')));
        const pages = records.filter((r) => r.url && r.type === 'node').map((r) => `@${r.name}`);
        return make(0, 'seed', `Created ${records.length} fixtures.`, records, pages.length ? `Check one with \`nune page ${pages[0]}\`. \`nune stop\` removes them.` : '`nune stop` removes them.');
      }
      case 'unseed': {
        const r = removeFixtures(config, repoRoot, reportDir);
        return make(r.left.length ? 1 : 0, 'unseed', `Removed ${r.removed} fixtures${r.left.length ? `, ${r.left.length} left: ${r.error}` : ''}.`, r.left, r.left.length ? 'Fix the error, then rerun.' : 'Nothing left to clean up.');
      }
      case 'config': {
        if (!st) throw new UsageError('No active run. Run `nune start <KEY>` first.');
        if (flags.baseline && flags.write) throw new UsageError('Use either --baseline or --write, not both.');
        if (flags.baseline) {
          const total = exportConfig(config, repoRoot, join(st.runDir, 'config-before'));
          return make(0, 'config', `Config baseline saved (${total} items).`, null, 'Change config through Drupal, then run `nune config`.');
        }
        const results = runConfigCompare(config, repoRoot, st.runDir, flags.write === true);
        const bad = results.filter((r) => !r.ok);
        const conflict = bad.find((r) => r.state === 'conflict');
        const next = conflict ? `Merge ${conflict.name} by hand: compare ${st.runDir}config-before and config-after.` : bad.length ? 'Run `nune config --write` to add only these changes to the sync folder.' : 'Review the sync folder with git diff.';
        return make(bad.length ? 1 : 0, 'config', `This run changed ${results.length} config items${bad.length ? `, ${bad.length} not in the sync folder` : ''}.`, results, next);
      }
      case 'drush': {
        const args = positional.slice(1);
        if (args.length === 0) throw new UsageError('Usage: nune drush <command> [args]');
        assertSafeDrush(args);
        const r = drush(config, repoRoot, args);
        return make(r.code === 0 ? 0 : 1, 'drush', `drush ${args[0]} ${r.code === 0 ? 'finished' : `failed (exit ${r.code})`}.`, { exitCode: r.code, stdout: lastLines(r.stdout.toString(), 40), stderr: lastLines(r.stderr, 10) }, r.code === 0 ? 'Carry on.' : 'Read stderr, then rerun.');
      }
      case 'check': {
        const checks = config.checks ?? {};
        const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
        if (only) for (const o of only) if (!checks[o] && o !== HOUSE_RULES) throw new UsageError(`Unknown check "${o}". Configured: ${Object.keys(checks).join(', ') || 'none'}.`);
        const results = await runChecks(repoRoot, config, { changed: flags.changed === true, only, base: st?.base });
        const bad = results.filter((r) => !r.ok);
        const summary = results.length === 0 ? 'Nothing was checked: no checks are configured.' : bad.length ? `${bad.length} of ${results.length} checks failed: ${bad.map((b) => b.name).join(', ')}.` : `${results.length} checks passed.`;
        return make(bad.length ? 1 : 0, 'check', summary, results, bad.length ? `Fix ${bad[0].name}, then rerun \`nune check --only ${bad[0].name}\`.` : results.length ? 'Checks are clean.' : 'Add checks to the project config.');
      }
      case 'page': {
        const target = positional[1];
        if (!target) throw new UsageError(`Usage: ${PAGE_USAGE}`);
        if (flags.baseline && flags.compare) throw new UsageError('Use either --baseline or --compare, not both.');
        const { url, label } = resolveTarget(config, target, reportDir);
        const stepsPath = typeof flags.steps === 'string' ? [resolve(process.cwd(), flags.steps), join(reportDir, flags.steps)].find(existsSync) ?? join(reportDir, flags.steps) : null;
        const steps = stepsPath ? { name: basename(stepsPath, extname(stepsPath)), list: parseSteps(readInput(stepsPath, 'steps')) } : undefined;
        const tolerance = typeof flags.tolerance === 'string' ? Number(flags.tolerance) : undefined;
        if (tolerance !== undefined && !(tolerance >= 0 && tolerance < 1)) throw new UsageError('--tolerance is a share of pixels between 0 and 1, e.g. 0.005');
        let widths: number[] | undefined;
        if (typeof flags.widths === 'string') {
          widths = flags.widths.split(',').map((s) => parseInt(s, 10));
          if (widths.some((w) => !Number.isFinite(w) || w < 200 || w > 4000)) throw new UsageError('--widths needs numbers between 200 and 4000, e.g. 375,1280');
        }
        const results = await runPage(config, url, label, runDirFor(config.name), {
          full: flags.full === true, widths, baseline: flags.baseline === true, compare: flags.compare === true,
          steps, tolerance, repoRoot, as: typeof flags.as === 'string' ? flags.as : undefined,
          mask: typeof flags.mask === 'string' ? flags.mask.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
        });
        const bad = results.filter((r) => !r.ok);
        const ac = typeof flags.ac === 'string' ? `[${flags.ac}] ` : '';
        const verb = flags.baseline ? 'Baseline saved' : flags.compare ? 'Compared' : 'Checked';
        const flaky = results.some((r) => r.flaky) ? ' (flaky on first try)' : '';
        const summary = `${ac}${verb} ${label} at ${results.map((r) => r.width).join(', ')}px: ${bad.length ? bad.length + ' of ' + results.length + ' widths failed' : 'all passed'}${flaky}.`;
        const failedStep = bad.find((r) => r.steps?.failed)?.steps?.failed;
        const next = failedStep ? `Step ${failedStep.step} failed: ${failedStep.error}` : bad.length ? 'Open the failing screenshot or diffImage, fix, rerun.' : flags.baseline ? 'Make the change, then rerun with --compare.' : 'No action needed.';
        return make(bad.length ? 1 : 0, 'page', summary, results, next);
      }
    }
    throw new UsageError(USAGE);
  }
}

const r = await main(process.argv.slice(2));
process.stdout.write(r.text + '\n');
process.exitCode = r.exit;
