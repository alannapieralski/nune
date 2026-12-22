import type { AddedLines } from '../../core/git/changes.js';
import type { CheckError } from '../errors/parse_errors.js';

type CheckResult = {
  name: string;
  ok: boolean;
  skipped?: boolean;
  durationMs: number;
  exitCode: number | null;
  output: string;
  errors: CheckError[];
};
type Outcome = Omit<CheckResult, 'name' | 'durationMs'>;
type Changes = {
  files: string[];
  added: AddedLines;
};

export {
  type Changes,
  type CheckResult,
  type Outcome,
};
