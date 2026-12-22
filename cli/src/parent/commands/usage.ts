import type { Stack } from '../core/stack.js';

const PARENT_USAGE = [
  'init',
  'start <KEY>',
  'stop [--keep-fixtures]',
  'active',
  'stage <name>',
  'times',
  'check [--changed] [--only a,b]',
];

function usageOf(stack: Stack): string {
  const commands = [...PARENT_USAGE, ...stack.usage].join(' | ');

  return `nune ${commands}  (add --pretty for text)`;
}

export {
  usageOf,
};
