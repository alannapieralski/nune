import { extname } from 'node:path';

function findPattern(pattern: RegExp) {
  return function findMatches(text: string): number[] {
    return [...text.matchAll(pattern)].map((match) => match.index);
  };
}

/** The extension without its dot. */
function extensionOf(file: string): string {
  return extname(file).slice(1);
}

export {
  extensionOf,
  findPattern,
};
