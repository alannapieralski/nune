import type { Locator } from 'playwright-core';

/** The first computed style that differs from what was expected, or an empty string. */
export async function findCssMismatch(target: Locator, css: Record<string, string>): Promise<string> {
  const actual = await target.evaluate((el, names) => names.map((name) => getComputedStyle(el).getPropertyValue(name)), Object.keys(css));
  const wrong = Object.entries(css).map(([name, expected], i) => ({ name, expected: String(expected), got: actual[i] })).find((c) => c.got !== c.expected);
  return wrong ? `${wrong.name} is "${wrong.got}", expected "${wrong.expected}"` : '';
}
