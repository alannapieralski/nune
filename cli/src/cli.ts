import { active, NOT_SET_UP } from './commands/active.js';
import { check } from './commands/check.js';
import type { Command, CommandInput, CommandOutcome, ReportOwner } from './commands/command.js';
import { config } from './commands/config.js';
import { drush } from './commands/drush.js';
import { env } from './commands/env.js';
import { init } from './commands/init.js';
import { page } from './commands/page.js';
import { seed } from './commands/seed.js';
import { stage } from './commands/stage.js';
import { start } from './commands/start.js';
import { stop } from './commands/stop.js';
import { times } from './commands/times.js';
import { unseed } from './commands/unseed.js';
import { USAGE } from './commands/usage.js';
import { parseArgs, type Flags } from './core/args.js';
import { resolveProject } from './core/config.js';
import { ConfigError, EXIT, ExpectedError, messageOf, suggestFix, UsageError } from './core/errors.js';
import { capEnvelope, pretty } from './core/output.js';
import { runsDir } from './core/paths.js';
import { readRun, runDirFor } from './core/run.js';

type CommandLine = { name: string; args: string[]; flags: Flags };
type Report = { command: string; owner: ReportOwner; outcome: CommandOutcome };

const DRUSH = 'drush';
const PRETTY_FLAG = '--pretty';
const ERROR_SUMMARY_LENGTH = 300;

const NO_OWNER: ReportOwner = { project: null, ticket: null, reportDir: runsDir('_unknown') };

const COMMANDS = new Map<string, Command>(Object.entries({
  start, stop, active, stage, times, check, page, env, seed, unseed, config, drush,
}));

const isPretty = (argv: string[]) => argv[0] !== DRUSH && argv.includes(PRETTY_FLAG);

/** Reads the command line. Everything after drush belongs to drush, flags included. */
function readCommandLine(argv: string[]): CommandLine {
  const [first, ...rest] = argv;
  if (first === DRUSH) return { name: first, args: rest, flags: {} };
  const { positional: [name = '', ...args], flags } = parseArgs(argv.filter((argument) => argument !== PRETTY_FLAG));
  return { name, args, flags };
}

function describeFailure(error: unknown): CommandOutcome {
  const message = messageOf(error);
  if (error instanceof ExpectedError) {
    return { exitCode: error.exitCode, summary: message, results: null, next: error.next };
  }
  const summary = `Unexpected error: ${message}`.slice(0, ERROR_SUMMARY_LENGTH);
  return { exitCode: EXIT.failed, summary, results: null, next: suggestFix(message) };
}

function findCommand({ name, flags }: CommandLine): Command {
  if (!name || name === 'help' || flags.help) throw new UsageError(`Usage: ${USAGE}`);
  const command = COMMANDS.get(name);
  if (!command) throw new UsageError(`Unknown command "${name}". ${USAGE}`);
  return command;
}

function readInput({ args, flags }: CommandLine): CommandInput {
  const project = resolveProject(process.cwd());
  const run = readRun(project.config.name);
  return { project, run, reportDir: runDirFor(project.config.name, run), args, flags };
}

async function runCommand(commandLine: CommandLine): Promise<Omit<Report, 'command'>> {
  let owner = NO_OWNER;
  try {
    if (commandLine.name === 'init' && !commandLine.flags.help) {
      const outcome = init(commandLine.flags);
      return { owner: { ...owner, ...outcome.owner }, outcome };
    }
    const command = findCommand(commandLine);
    const input = readInput(commandLine);
    owner = { project: input.project.config.name, ticket: input.run?.ticket ?? null, reportDir: input.reportDir };
    const outcome = await command(input);
    return { owner: { ...owner, ...outcome.owner }, outcome };
  } catch (error) {
    const isOutsideProject = owner.project === null && error instanceof ConfigError;
    const outcome = commandLine.name === 'active' && isOutsideProject ? NOT_SET_UP : describeFailure(error);
    return { owner, outcome };
  }
}

async function runCommandLine(argv: string[]): Promise<Report> {
  try {
    const commandLine = readCommandLine(argv);
    return { command: commandLine.name, ...(await runCommand(commandLine)) };
  } catch (error) {
    const command = argv.find((argument) => !argument.startsWith('--')) ?? '';
    return { command, owner: NO_OWNER, outcome: describeFailure(error) };
  }
}

const argv = process.argv.slice(2);
const { command, owner, outcome } = await runCommandLine(argv);
const { exitCode, summary, results, next } = outcome;
const envelope = {
  ok: exitCode === EXIT.ok,
  command: command || 'nune',
  project: owner.project,
  ticket: owner.ticket,
  summary,
  results,
  next,
};
process.stdout.write(`${isPretty(argv) ? pretty(envelope) : capEnvelope(envelope, owner.reportDir)}\n`);
process.exitCode = exitCode;
