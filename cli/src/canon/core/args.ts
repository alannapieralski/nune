import { UsageError } from './errors.js';

type Flags = Record<string, string | boolean>;
type ParsedArgs = {
  positional: string[];
  flags: Flags;
};
type Flag = {
  name: string;
  value?: string;
};

const FLAG_PREFIX = '--';
const PRETTY_FLAG = '--pretty';
const CANON_FLAGS_WITH_VALUE = ['name', 'only'];

function splitFlag(argument: string): Flag {
  const flag = argument.slice(FLAG_PREFIX.length);
  const equalsIndex = flag.indexOf('=');

  if (equalsIndex === -1) {
    return {
      name: flag,
    };
  }

  return {
    name: flag.slice(0, equalsIndex),
    value: flag.slice(equalsIndex + 1),
  };
}

function takeValue(name: string, remaining: string[]): string {
  const value = remaining.shift();

  if (value === undefined || value.startsWith(FLAG_PREFIX)) {
    throw new UsageError(`--${name} needs a value`);
  }

  return value;
}

function readFlagValue({ name, value }: Flag, remaining: string[], flagsWithValue: Set<string>): string | boolean {
  if (value !== undefined) {
    return value;
  }

  if (flagsWithValue.has(name)) {
    return takeValue(name, remaining);
  }

  return true;
}

function parseArgs(commandLineArguments: string[], stackFlagsWithValue: string[] = []): ParsedArgs {
  const flagsWithValue = new Set([...CANON_FLAGS_WITH_VALUE, ...stackFlagsWithValue]);
  const positional: string[] = [];
  const flags: Flags = {};
  const remaining = [...commandLineArguments];

  while (remaining.length > 0) {
    const argument = String(remaining.shift());

    if (!argument.startsWith(FLAG_PREFIX)) {
      positional.push(argument);
      continue;
    }

    const flag = splitFlag(argument);

    flags[flag.name] = readFlagValue(flag, remaining, flagsWithValue);
  }

  return {
    positional,
    flags,
  };
}

function textFlag(flags: Flags, name: string): string | undefined {
  const value = flags[name];

  if (typeof value !== 'string') {
    return undefined;
  }

  return value;
}

/** The parts of a comma-separated flag. */
function listFlag(flags: Flags, name: string): string[] | undefined {
  const parts = textFlag(flags, name)?.split(',');

  if (!parts) {
    return undefined;
  }

  const trimmedParts = parts.map((part) => part.trim());

  return trimmedParts.filter(Boolean);
}

export {
  FLAG_PREFIX,
  listFlag,
  parseArgs,
  PRETTY_FLAG,
  textFlag,
  type Flags,
  type ParsedArgs,
};
