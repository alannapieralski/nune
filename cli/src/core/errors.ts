export const EXIT = { ok: 0, failed: 1, usage: 2, unreachable: 3, refused: 4 } as const;
export type ExitCode = (typeof EXIT)[keyof typeof EXIT];

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const firstLineOf = (error: unknown) => messageOf(error).split('\n')[0] ?? '';

export const suggestFix = (message: string) =>
  (message.includes('nune init') ? 'Run `nune init` in the repository.' : 'Fix the usage or config, then rerun.');

/** A failure nune knows how to explain, with its exit code and the next step for the user. */
export class ExpectedError extends Error {
  constructor(message: string, readonly exitCode: ExitCode, readonly next: string) {
    super(message);
  }
}

export class UsageError extends ExpectedError {
  constructor(message: string) {
    super(message, EXIT.usage, suggestFix(message));
  }
}

export class ConfigError extends ExpectedError {
  constructor(message: string) {
    super(message, EXIT.usage, suggestFix(message));
  }
}

export class UnreachableError extends ExpectedError {
  constructor(message: string) {
    super(message, EXIT.unreachable, 'Start the local site, then rerun.');
  }
}

export class GuardrailError extends ExpectedError {
  constructor(message: string) {
    super(message, EXIT.refused, 'Use a local URL only.');
  }
}
