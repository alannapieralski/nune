import { stripAnsi } from './terminal_text.js';

export type CheckError = { file: string; line: number; rule: string; message: string };

type ErrorFormat = { tool: string; pattern: RegExp; defaultRule: string };

export const ERROR_LIMIT = 10;
const MESSAGE_LENGTH = 200;

/** In order: the first pattern that matches a line wins. A format without a file uses the last file heading. */
const ERROR_FORMATS: ErrorFormat[] = [
  {
    tool: 'tsc',
    pattern: /^(?<file>.+?)\((?<line>\d+),\d+\):\s+error\s+(?<rule>TS\d+):\s+(?<message>.*)$/,
    defaultRule: '',
  },
  {
    tool: 'tsc --pretty',
    pattern: /^(?<file>.+?):(?<line>\d+):\d+\s+-\s+error\s+(?<rule>TS\d+):\s+(?<message>.*)$/,
    defaultRule: '',
  },
  {
    tool: 'phpcs --report=emacs',
    pattern: /^(?<file>.+?):(?<line>\d+):\d+:\s+(?:error|warning)\s+-\s+(?<message>.*)$/,
    defaultRule: 'phpcs',
  },
  {
    tool: 'eslint',
    pattern: /^\s+(?<line>\d+):\d+\s+(?:error|warning)\s+(?<message>.*?)\s{2,}(?<rule>[@\w/.-]+)\s*$/,
    defaultRule: '',
  },
  {
    tool: 'eslint without a rule',
    pattern: /^\s+(?<line>\d+):\d+\s+(?:error|warning)\s+(?<message>.*)$/,
    defaultRule: '',
  },
  {
    tool: 'vitest',
    pattern: /^\s*(?:FAIL|❯)\s+(?<file>\S+\.[cm]?[jt]sx?)(?:\s+>\s+(?<message>.*))?$/,
    defaultRule: 'vitest',
  },
];

const FILE_HEADING = /^(\/|[A-Za-z]:\\|\.\/)?[^\s:]+\.[cm]?[jt]sx?$|\.vue$/;

const isFileHeading = (line: string) => FILE_HEADING.test(line.trim()) && !line.startsWith(' ');

function parseLine(line: string, headingFile: string): CheckError | null {
  for (const { pattern, defaultRule } of ERROR_FORMATS) {
    const match = pattern.exec(line)?.groups;
    if (!match) continue;
    return {
      file: match.file ?? headingFile,
      line: Number(match.line ?? 0),
      rule: match.rule ?? defaultRule,
      message: (match.message ?? 'test file failed').slice(0, MESSAGE_LENGTH),
    };
  }
  return null;
}

/** Reads the errors of tsc, eslint, phpcs and vitest from their output. */
export function parseErrors(output: string, limit = ERROR_LIMIT): CheckError[] {
  const errors: CheckError[] = [];
  let headingFile = '';
  for (const rawLine of stripAnsi(output).split('\n')) {
    if (errors.length >= limit) break;
    const line = rawLine.replace(/\r$/, '');
    const error = parseLine(line, headingFile);
    if (error) errors.push(error);
    else if (isFileHeading(line)) headingFile = line.trim();
  }
  return errors;
}
