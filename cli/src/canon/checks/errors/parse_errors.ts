import { stripAnsi } from '../../core/text/text.js';
import { ERROR_FORMATS } from './formats.js';

type CheckError = {
  file: string;
  line: number;
  rule: string;
  message: string;
};

const ERROR_LIMIT = 10;
const MESSAGE_LENGTH = 200;
const FILE_HEADING = /^(\/|[A-Za-z]:\\|\.\/)?[^\s:]+\.[cm]?[jt]sx?$|\.vue$/;
const CARRIAGE_RETURN = /\r$/;

function isFileHeading(line: string): boolean {
  return FILE_HEADING.test(line.trim()) && !line.startsWith(' ');
}

function parseLine(line: string, headingFile: string): CheckError | null {
  for (const { pattern, defaultRule } of ERROR_FORMATS) {
    const groups = pattern.exec(line)?.groups;

    if (!groups) {
      continue;
    }

    const message = groups.message ?? 'test file failed';

    return {
      file: groups.file ?? headingFile,
      line: Number(groups.line ?? 0),
      rule: groups.rule ?? defaultRule,
      message: message.slice(0, MESSAGE_LENGTH),
    };
  }

  return null;
}

/** Reads the errors of tsc, eslint, phpcs and vitest from their output. */
function parseErrors(output: string, limit = ERROR_LIMIT): CheckError[] {
  const errors: CheckError[] = [];
  let headingFile = '';

  for (const rawLine of stripAnsi(output).split('\n')) {
    if (errors.length >= limit) {
      break;
    }

    const line = rawLine.replace(CARRIAGE_RETURN, '');
    const error = parseLine(line, headingFile);

    if (error) {
      errors.push(error);
    } else if (isFileHeading(line)) {
      headingFile = line.trim();
    }
  }

  return errors;
}

export {
  ERROR_LIMIT,
  parseErrors,
  type CheckError,
};
