import { messageOf } from '../errors.js';
import { ERROR_TEXT_LENGTH } from '../limits.js';

const TERMINAL_ESCAPE_SEQUENCE = /\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007]*\u0007/g;
const LINES_KEPT = 20;
const TRAILING_SLASHES = /\/+$/;

function stripAnsi(text: string): string {
  return text.replace(TERMINAL_ESCAPE_SEQUENCE, '');
}

function lastLines(text: string, count = LINES_KEPT): string {
  const cleanText = stripAnsi(text).trimEnd();
  const lines = cleanText.split('\n');

  return lines.slice(-count).join('\n');
}

function lastLineOf(text: string): string {
  const lines = text.trim().split('\n');
  const lastLine = lines.pop() ?? '';

  return lastLine.trim().slice(0, ERROR_TEXT_LENGTH);
}

function firstLineOf(error: unknown): string {
  const [firstLine = ''] = messageOf(error).split('\n');

  return firstLine;
}

export {
  TRAILING_SLASHES,
  firstLineOf,
  lastLineOf,
  lastLines,
  stripAnsi,
};
