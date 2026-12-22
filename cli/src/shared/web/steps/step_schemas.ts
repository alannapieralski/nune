import { z } from 'zod';
import { MAX_SIDE, MIN_SIDE } from '../page/viewport.js';

/** YAML reads 2024 or true as a number or boolean, where a step means the text. */
const asText = z.union([z.string(), z.number(), z.boolean()]).transform(String);
const name = z.string().min(1);

const side = z.number().int()
  .min(MIN_SIDE)
  .max(MAX_SIDE);

const typeSchema = z.strictObject({
  into: name,
  text: z.string(),
});

const selectSchema = z.strictObject({
  from: name,
  option: asText,
});

const viewportSchema = z.tuple([side, side]);

const elementShape = {
  visible: z.boolean().optional(),
  focused: z.boolean().optional(),
  reachable: z.boolean().optional(),
  text: asText.optional(),
  value: asText.optional(),
  count: z.number().int()
    .min(0)
    .optional(),
  attr: z.record(z.string(), asText.nullable()).optional(),
  css: z.record(z.string(), asText).optional(),
};

const ELEMENT_EXPECTATIONS = Object.keys(elementShape);

/** Refuses an expectation that would pass without checking what it says. */
function checksSomething(expected: {
  selector?: string;
  url?: string;
}): boolean {
  const assertsElement = Object.keys(expected).some((key) => ELEMENT_EXPECTATIONS.includes(key));

  if (expected.selector) {
    return assertsElement;
  }

  return Boolean(expected.url) && !assertsElement;
}

const expectationSchema = z.strictObject({
  selector: name.optional(),
  url: name.optional(),
  ...elementShape,
}).refine(checksSomething);

type Expectation = z.infer<typeof expectationSchema>;

export {
  ELEMENT_EXPECTATIONS,
  expectationSchema,
  selectSchema,
  typeSchema,
  viewportSchema,
  name as nameSchema,
  type Expectation,
};
