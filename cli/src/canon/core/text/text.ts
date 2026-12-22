import { stripVTControlCharacters } from 'node:util';
import { messageOf } from '../errors.js';
import { ERROR_TEXT_LENGTH } from '../limits.js';

const LINES_KEPT = 20;
const TRAILING_SLASHES = /\/+$/;

function lastLines(text: string, count = LINES_KEPT): string {
  const cleanText = stripVTControlCharacters(text).trimEnd();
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
};
