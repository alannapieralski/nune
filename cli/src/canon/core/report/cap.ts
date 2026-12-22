import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { writeJsonFile } from '../data/files.js';
import { BYTES_PER_KILOBYTE } from '../limits.js';
import type { Envelope } from './report.js';
import { slim, SLIM } from './slim.js';

const CAP_KILOBYTES = 4;
const CAP_BYTES = CAP_KILOBYTES * BYTES_PER_KILOBYTE;
const SHORT_SUMMARY_LENGTH = 200;

function isWithinCap(envelope: Envelope): boolean {
  return Buffer.byteLength(JSON.stringify(envelope)) <= CAP_BYTES;
}

/** Leaves out results from the end until the envelope fits, or all of them when they are not a list. */
function dropResults(envelope: Envelope): Envelope {
  if (!Array.isArray(envelope.results)) {
    return {
      ...envelope,
      results: null,
    };
  }

  const results = [...envelope.results];

  while (results.length > 0 && !isWithinCap({
    ...envelope,
    results,
  })) {
    results.pop();
  }

  return {
    ...envelope,
    results,
  };
}

function saveFullReport(envelope: Envelope, reportDir: string): string {
  mkdirSync(reportDir, {
    recursive: true,
  });

  const path = join(reportDir, `report-${envelope.command}-${Date.now()}.json`);

  writeJsonFile(path, envelope);

  return path;
}

function shrink(envelope: Envelope): Envelope {
  for (const level of Object.values(SLIM)) {
    const slimmed = {
      ...envelope,
      results: slim(envelope.results, level),
    };

    if (isWithinCap(slimmed)) {
      return slimmed;
    }
  }

  const slimmestResults = slim(envelope.results, SLIM.withoutProblems);

  const shortened = dropResults({
    ...envelope,
    results: slimmestResults,
  });

  if (isWithinCap(shortened)) {
    return shortened;
  }

  const summary = envelope.summary.slice(0, SHORT_SUMMARY_LENGTH);

  return {
    ...shortened,
    summary,
    results: null,
  };
}

/** The JSON to print. Saves the full report to reportDir when it has to leave something out. */
function capEnvelope(envelope: Envelope, reportDir: string): string {
  if (isWithinCap(envelope)) {
    return JSON.stringify(envelope);
  }

  const fullReport = saveFullReport(envelope, reportDir);

  const shrunk = shrink({
    ...envelope,
    truncated: true,
    fullReport,
  });

  return JSON.stringify(shrunk);
}

export {
  capEnvelope,
};
