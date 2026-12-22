import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isRecord } from './record.js';

export type Envelope = {
  ok: boolean;
  command: string;
  project: string | null;
  ticket: string | null;
  summary: string;
  results: unknown;
  next: string;
  truncated?: boolean;
  fullReport?: string;
};

const CAP_BYTES = 4096;
const ERRORS_KEPT = 2;
const SHORT_SUMMARY_LENGTH = 200;
const PROBLEM_LISTS = new Set(['errors', 'axe', 'failedRequests', 'consoleErrors', 'pageErrors']);

const SLIM = { withoutOutput: 1, withFewErrors: 2, withoutProblems: 3 } as const;
type SlimLevel = (typeof SLIM)[keyof typeof SLIM];

const isWithinCap = (envelope: Envelope) => Buffer.byteLength(JSON.stringify(envelope)) <= CAP_BYTES;

/** Leaves out the least useful parts of a result. Each level also does what the ones below it do. */
function slim(value: unknown, level: SlimLevel): unknown {
  if (Array.isArray(value)) return value.map((item) => slim(item, level));
  if (!isRecord(value)) return value;
  const slimmed: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === 'output') continue;
    if (level >= SLIM.withoutProblems && PROBLEM_LISTS.has(key)) continue;
    const hasFewErrors = level >= SLIM.withFewErrors && key === 'errors' && Array.isArray(child);
    slimmed[key] = hasFewErrors ? child.slice(0, ERRORS_KEPT) : slim(child, level);
  }
  return slimmed;
}

/** Leaves out results from the end until the envelope fits, or all of them when they are not a list. */
function dropResults(envelope: Envelope): Envelope {
  if (!Array.isArray(envelope.results)) return { ...envelope, results: null };
  const results = [...envelope.results];
  while (results.length > 0 && !isWithinCap({ ...envelope, results })) results.pop();
  return { ...envelope, results };
}

function saveFullReport(envelope: Envelope, reportDir: string): string {
  mkdirSync(reportDir, { recursive: true });
  const path = join(reportDir, `report-${envelope.command}-${Date.now()}.json`);
  writeFileSync(path, JSON.stringify(envelope, null, 2));
  return path;
}

function shrink(envelope: Envelope): Envelope {
  for (const level of Object.values(SLIM)) {
    const slimmed = { ...envelope, results: slim(envelope.results, level) };
    if (isWithinCap(slimmed)) return slimmed;
  }
  const shortened = dropResults({ ...envelope, results: slim(envelope.results, SLIM.withoutProblems) });
  if (isWithinCap(shortened)) return shortened;
  return { ...shortened, summary: envelope.summary.slice(0, SHORT_SUMMARY_LENGTH), results: null };
}

/** The JSON to print. Saves the full report to reportDir when it has to leave something out. */
export function capEnvelope(envelope: Envelope, reportDir: string): string {
  if (isWithinCap(envelope)) return JSON.stringify(envelope);
  const fullReport = saveFullReport(envelope, reportDir);
  return JSON.stringify(shrink({ ...envelope, truncated: true, fullReport }));
}

function prettyResult({ ok, name, width, stage }: Record<string, unknown>): string {
  const label = name ?? width ?? stage ?? '?';
  if (typeof ok !== 'boolean') return `  -    ${label}`;
  return `  ${ok ? 'ok  ' : 'FAIL'} ${label}`;
}

export function pretty(envelope: Envelope): string {
  const results: Record<string, unknown>[] = Array.isArray(envelope.results) ? envelope.results : [];
  return [
    `${envelope.ok ? 'OK' : 'FAIL'} ${envelope.command}: ${envelope.summary}`,
    ...results.map(prettyResult),
    `next: ${envelope.next}`,
  ].join('\n');
}
