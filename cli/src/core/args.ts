import { UsageError } from './errors.js';

export type Flags = Record<string, string | boolean>;
export type ParsedArgs = { positional: string[]; flags: Flags };

const FLAG_PREFIX = '--';
const FLAGS_WITH_VALUE = new Set(['name', 'only', 'widths', 'ac', 'steps', 'as', 'mask', 'tolerance']);

function splitFlag(argument: string): { name: string; value?: string } {
  const flag = argument.slice(FLAG_PREFIX.length);
  const equals = flag.indexOf('=');
  if (equals === -1) return { name: flag };
  return { name: flag.slice(0, equals), value: flag.slice(equals + 1) };
}

function takeValue(name: string, remaining: string[]): string {
  const value = remaining.shift();
  if (value === undefined || value.startsWith(FLAG_PREFIX)) throw new UsageError(`--${name} needs a value`);
  return value;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const positional: string[] = [];
  const flags: Flags = {};
  const remaining = [...argv];
  for (let argument = remaining.shift(); argument !== undefined; argument = remaining.shift()) {
    if (!argument.startsWith(FLAG_PREFIX)) {
      positional.push(argument);
      continue;
    }
    const { name, value } = splitFlag(argument);
    flags[name] = value ?? (FLAGS_WITH_VALUE.has(name) ? takeValue(name, remaining) : true);
  }
  return { positional, flags };
}

export function textFlag(flags: Flags, name: string): string | undefined {
  const value = flags[name];
  return typeof value === 'string' ? value : undefined;
}

/** The parts of a comma-separated flag. */
export function listFlag(flags: Flags, name: string): string[] | undefined {
  return textFlag(flags, name)?.split(',').map((part) => part.trim()).filter(Boolean);
}
