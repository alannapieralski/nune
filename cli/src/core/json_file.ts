import { readFileSync } from 'node:fs';

/** The content of a JSON file, or null when it is missing or not valid. */
export function readJsonFile<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch {
    return null;
  }
}
