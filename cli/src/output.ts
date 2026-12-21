import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const CAP = 4096;

export interface Envelope {
  ok: boolean;
  command: string;
  project: string | null;
  ticket: string | null;
  summary: string;
  results: unknown;
  next: string;
  truncated?: boolean;
  fullReport?: string;
}

const size = (o: unknown) => Buffer.byteLength(JSON.stringify(o));

function slim(value: unknown, level: number): unknown {
  if (Array.isArray(value)) return value.map((v) => slim(v, level));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (level >= 1 && k === 'output') continue;
      if (level >= 2 && k === 'errors' && Array.isArray(v)) {
        out[k] = v.slice(0, 2);
        continue;
      }
      if (level >= 3 && (k === 'errors' || k === 'axe' || k === 'failedRequests' || k === 'consoleErrors' || k === 'pageErrors')) continue;
      out[k] = slim(v, level);
    }
    return out;
  }
  return value;
}

/** Returns the JSON text to print, writing the full report to reportDir when over the cap. */
export function capEnvelope(env: Envelope, reportDir: string): string {
  if (size(env) <= CAP) return JSON.stringify(env);
  mkdirSync(reportDir, { recursive: true });
  const fullReport = join(reportDir, `report-${env.command}-${Date.now()}.json`);
  writeFileSync(fullReport, JSON.stringify(env, null, 2));
  const base: Envelope = { ...env, truncated: true, fullReport };
  for (let level = 1; level <= 3; level++) {
    const t = { ...base, results: slim(env.results, level) };
    if (size(t) <= CAP) return JSON.stringify(t);
  }
  const slimmed = slim(env.results, 3);
  let results: unknown = null;
  if (Array.isArray(slimmed)) {
    const arr = [...slimmed];
    while (arr.length > 0 && size({ ...base, results: arr }) > CAP) arr.pop();
    results = arr;
  }
  let out: Envelope = { ...base, results };
  if (size(out) > CAP) out = { ...out, summary: out.summary.slice(0, 200), results: null };
  return JSON.stringify(out);
}

export function pretty(env: Envelope): string {
  const lines = [`${env.ok ? 'OK' : 'FAIL'} ${env.command}: ${env.summary}`];
  if (Array.isArray(env.results)) {
    for (const r of env.results as Record<string, unknown>[]) {
      const label = (r.name ?? r.width ?? '?') as string;
      lines.push(`  ${r.ok ? 'ok  ' : 'FAIL'} ${label}`);
    }
  }
  lines.push(`next: ${env.next}`);
  if (env.fullReport) lines.push(`full report: ${env.fullReport}`);
  return lines.join('\n');
}
