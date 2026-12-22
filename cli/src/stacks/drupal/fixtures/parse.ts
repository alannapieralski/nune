import { parse } from 'yaml';
import { isRecord } from '../../../canon/core/data/record.js';
import { UsageError } from '../../../canon/core/errors.js';

type FixtureSpec = {
  name: string;
  type: string;
  bundle?: unknown;
  fields: object;
};

const FIXTURE_NAME = /^[\w-]+$/;

function parseFixture([name, definition]: [string, unknown]): FixtureSpec {
  if (!FIXTURE_NAME.test(name)) {
    throw new UsageError(`Fixture name "${name}" can only use letters, digits, _ and -.`);
  }

  if (!isRecord(definition) || typeof definition.type !== 'string' || !isRecord(definition.fields)) {
    throw new UsageError(`Fixture "${name}" needs type and fields.`);
  }

  return {
    name,
    type: definition.type,
    bundle: definition.bundle,
    fields: definition.fields,
  };
}

function parseFixtures(text: string): FixtureSpec[] {
  const document: unknown = parse(text);

  if (!isRecord(document) || Array.isArray(document)) {
    throw new UsageError('A fixture file is a map of name to { type, bundle, fields }.');
  }

  return Object.entries(document).map(parseFixture);
}

export {
  parseFixtures,
  type FixtureSpec,
};
