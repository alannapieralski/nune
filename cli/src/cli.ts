import { join } from 'node:path';
import { parseArgs, UsageError } from './args.js';
import { runChecks } from './check.js';
import { ConfigError, nuneHome, resolveProject } from './config.js';
import { GuardrailError } from './guard.js';
import { runInit } from './init.js';
import { capEnvelope, pretty, type Envelope } from './output.js';
import { resolveTarget, runPage, UnreachableError } from './page.js';
import { readState, runDirFor, startRun, stopRun } from './state.js';

const USAGE = 'nune init | start <KEY> | stop | active | check [--changed] [--only a,b] | page <name-or-path> [--full] [--widths 375,1280] [--baseline|--compare] [--ac id]  (add --pretty for text)';

interface Out { exit: number; env: Envelope }

async function main(argv: string[]): Promise<{ text: string; exit: number }> {
  const pr = argv.includes('--pretty');
  const { positional, flags } = parseArgs(argv.filter((a) => a !== '--pretty'));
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
    if (!['start', 'stop', 'active', 'check', 'page'].includes(cmd)) throw new UsageError(`Unknown command "${cmd}". ${USAGE}`);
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
        const had = stopRun(config.name);
        ticket = null;
        return make(0, 'stop', had ? 'Run stopped.' : 'No active run.', { active: false }, 'Run `nune start <KEY>` for the next ticket.');
      }
      case 'active':
        return make(st ? 0 : 1, 'active', st ? `Run ${st.ticket} is active.` : 'No active run.', { active: !!st, ticket: st?.ticket ?? null }, st ? 'Continue the ticket.' : 'Run `nune start <KEY>`.');
      case 'check': {
        const checks = config.checks ?? {};
        const only = typeof flags.only === 'string' ? flags.only.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
        if (only) for (const o of only) if (!checks[o]) throw new UsageError(`Unknown check "${o}". Configured: ${Object.keys(checks).join(', ') || 'none'}.`);
        const results = await runChecks(repoRoot, checks, { changed: flags.changed === true, only });
        const bad = results.filter((r) => !r.ok);
        const summary = results.length === 0 ? 'No checks configured.' : bad.length ? `${bad.length} of ${results.length} checks failed: ${bad.map((b) => b.name).join(', ')}.` : `${results.length} checks passed.`;
        return make(bad.length ? 1 : 0, 'check', summary, results, bad.length ? `Fix ${bad[0].name}, then rerun \`nune check --only ${bad[0].name}\`.` : 'Checks are clean.');
      }
      case 'page': {
        const target = positional[1];
        if (!target) throw new UsageError('Usage: nune page <name-or-path> [--full] [--widths 375,1280] [--baseline | --compare] [--ac <id>]');
        if (flags.baseline && flags.compare) throw new UsageError('Use either --baseline or --compare, not both.');
        const { url, label } = resolveTarget(config, target);
        let widths: number[] | undefined;
        if (typeof flags.widths === 'string') {
          widths = flags.widths.split(',').map((s) => parseInt(s, 10));
          if (widths.some((w) => !Number.isFinite(w) || w < 200 || w > 4000)) throw new UsageError('--widths needs numbers between 200 and 4000, e.g. 375,1280');
        }
        const results = await runPage(config, url, label, runDirFor(config.name), {
          full: flags.full === true, widths, baseline: flags.baseline === true, compare: flags.compare === true,
        });
        const bad = results.filter((r) => !r.ok);
        const ac = typeof flags.ac === 'string' ? `[${flags.ac}] ` : '';
        const verb = flags.baseline ? 'Baseline saved' : flags.compare ? 'Compared' : 'Checked';
        const flaky = results.some((r) => r.flaky) ? ' (flaky on first try)' : '';
        const summary = `${ac}${verb} ${label} at ${results.map((r) => r.width).join(', ')}px: ${bad.length ? bad.length + ' of ' + results.length + ' widths failed' : 'all passed'}${flaky}.`;
        const next = bad.length ? 'Open the failing screenshot or diffImage, fix, rerun.' : flags.baseline ? 'Make the change, then rerun with --compare.' : 'No action needed.';
        return make(bad.length ? 1 : 0, 'page', summary, results, next);
      }
    }
    throw new UsageError(USAGE);
  }
}

const r = await main(process.argv.slice(2));
process.stdout.write(r.text + '\n');
process.exitCode = r.exit;
