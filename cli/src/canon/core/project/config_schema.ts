import { z } from 'zod';
import { isRecord } from '../data/record.js';

const text = z.string().min(1);
const textList = z.array(z.string());
/** YAML reads an unquoted 404 as a number, where the setting means the text. */
const looseTextList = z.array(z.union([z.string(), z.number()]).transform(String));

const checkSchema = z.object({
  cmd: text,
  cwd: z.string().optional(),
  timeout: z.coerce.number().positive()
    .optional(),
  ext: textList.optional(),
  newLinesOnly: z.boolean().optional(),
});

const ruleSchema = z.object({
  name: text,
  ext: textList,
  pattern: text,
  message: text,
});

const projectFields = z.looseObject({
  name: z.string(),
  roots: textList,
  type: z.string().optional(),
  baseUrl: z.string().optional(),
  ignoreHttpsErrors: z.boolean().optional(),
  browserPath: z.string().optional(),
  checks: z.record(z.string(), checkSchema).optional(),
  widths: z.object({
    default: z.array(z.number()).optional(),
    full: z.array(z.number()).optional(),
  }).optional(),
  pages: z.record(z.string(), z.string()).optional(),
  mask: textList.optional(),
  tolerance: z.coerce.number().min(0)
    .optional(),
  ignoreErrors: looseTextList.optional(),
  rules: z.array(ruleSchema).optional(),
  exclude: textList.optional(),
});

/** Drops settings written with no value, at any depth, which YAML reads as null. */
function withoutEmptySettings(document: unknown): unknown {
  if (!isRecord(document) || Array.isArray(document)) {
    return document;
  }

  const settings = Object.entries(document).filter(([, value]) => value !== null);

  return Object.fromEntries(settings.map(([key, value]) => [key, withoutEmptySettings(value)]));
}

const projectConfigSchema = z.preprocess(withoutEmptySettings, projectFields);

export {
  checkSchema,
  projectConfigSchema,
  ruleSchema,
};
