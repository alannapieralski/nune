import type { Envelope } from './report.js';

function verdictOf(ok: unknown): string {
  if (typeof ok !== 'boolean') {
    return '-   ';
  }

  if (ok) {
    return 'ok  ';
  }

  return 'FAIL';
}

function prettyResult({ ok, name, width, stage }: Record<string, unknown>): string {
  const label = name ?? width ?? stage ?? '?';

  return `  ${verdictOf(ok)} ${label}`;
}

function headline({ ok, command, summary }: Envelope): string {
  let status = 'FAIL';

  if (ok) {
    status = 'OK';
  }

  return `${status} ${command}: ${summary}`;
}

function pretty(envelope: Envelope): string {
  let results: Record<string, unknown>[] = [];

  if (Array.isArray(envelope.results)) {
    results = envelope.results;
  }

  const lines = [headline(envelope), ...results.map(prettyResult), `next: ${envelope.next}`];

  return lines.join('\n');
}

export {
  pretty,
};
