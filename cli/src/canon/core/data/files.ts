import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const JSON_INDENT_SPACES = 2;

/** The content of a JSON file, or null when it is missing or not valid. */
function readJsonFile<Content>(path: string): Content | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as Content;
  } catch {
    return null;
  }
}

function readTextOrNull(path: string): string | null {
  if (!existsSync(path)) {
    return null;
  }

  return readFileSync(path, 'utf8');
}

function writeJsonFile(path: string, content: unknown): void {
  writeFileSync(path, JSON.stringify(content, null, JSON_INDENT_SPACES));
}

export {
  readJsonFile,
  readTextOrNull,
  writeJsonFile,
};
