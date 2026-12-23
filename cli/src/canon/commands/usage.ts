import type { Stack } from '../core/stack.js';

const CANON_USAGE = [
  'init',
  'start <KEY>',
  'stop [--keep-fixtures]',
  'active',
  'stage <name>',
  'times [KEY]',
  'usage [KEY]',
  'check [--changed] [--only a,b]',
];

function usageOf(stack: Stack): string {
  const commands = [...CANON_USAGE, ...stack.usage].join(' | ');

  return `nune ${commands}  (add --pretty for text)`;
}

export {
  usageOf,
};
