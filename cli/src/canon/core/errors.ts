const EXIT = {
  ok: 0,
  failed: 1,
  usage: 2,
  unreachable: 3,
  refused: 4,
} as const;

type ExitCode = (typeof EXIT)[keyof typeof EXIT];

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function suggestFix(message: string): string {
  if (message.includes('nune init')) {
    return 'Run `nune init` in the repository.';
  }

  return 'Fix the usage or config, then rerun.';
}

class ExpectedError extends Error {
  constructor(message: string, readonly exitCode: ExitCode, readonly next: string) {
    super(message);
  }
}

class UsageError extends ExpectedError {
  constructor(message: string) {
    super(message, EXIT.usage, suggestFix(message));
  }
}

class ConfigError extends ExpectedError {
  constructor(message: string) {
    super(message, EXIT.usage, suggestFix(message));
  }
}

class UnreachableError extends ExpectedError {
  constructor(message: string) {
    super(message, EXIT.unreachable, 'Start the local site, then rerun.');
  }
}

class GuardrailError extends ExpectedError {
  constructor(message: string, next = 'Use a local URL only.') {
    super(message, EXIT.refused, next);
  }
}

export {
  ConfigError,
  EXIT,
  ExpectedError,
  GuardrailError,
  messageOf,
  suggestFix,
  UnreachableError,
  UsageError,
  type ExitCode,
};
