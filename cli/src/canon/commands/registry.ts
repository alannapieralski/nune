import type { Stack } from '../core/stack.js';
import type { Flags } from '../core/args.js';
import type { Command } from '../core/command.js';
import { UsageError } from '../core/errors.js';
import { active } from './run/active.js';
import { stage } from './run/stage.js';
import { start } from './run/start.js';
import { stop } from './run/stop.js';
import { times } from './run/times.js';
import { createUsageCommand } from './run/usage_report.js';
import { usageOf } from './usage.js';
import { check } from './verify/check.js';

const CANON_COMMANDS: Record<string, Command> = {
  start,
  stop,
  active,
  stage,
  times,
  check,
};

const usageReport = createUsageCommand(Object.keys(CANON_COMMANDS));

function findCommand(name: string, flags: Flags, stack: Stack): Command {
  const usage = usageOf(stack);

  if (!name || name === 'help' || flags.help) {
    throw new UsageError(`Usage: ${usage}`);
  }

  const commands = new Map(Object.entries({
    ...CANON_COMMANDS,
    usage: usageReport,
    ...stack.commands,
  }));

  const command = commands.get(name);

  if (!command) {
    throw new UsageError(`Unknown command "${name}". ${usage}`);
  }

  return command;
}

export {
  findCommand,
};
