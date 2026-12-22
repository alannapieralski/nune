import AxeBuilder from '@axe-core/playwright';
import type { Page } from 'playwright-core';

export type AxeViolation = { id: string; impact: string; help: string; targets: string[]; count: number };
export type AxeReport = { newViolations: AxeViolation[]; keys: string[] };

const REPORTED_IMPACTS = ['serious', 'critical'];
const TARGETS_KEPT = 3;

const keyOf = (id: string, target: string) => `${id} ${target}`;

/** Finds serious accessibility problems. Those already known are left out of newViolations, but not of keys. */
export async function runAxe(page: Page, knownKeys: Set<string> = new Set()): Promise<AxeReport> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const severe = violations
    .filter(({ impact }) => REPORTED_IMPACTS.includes(String(impact)))
    .map(({ id, impact, help, nodes }) => ({
      id,
      impact: String(impact),
      help,
      targets: nodes.map((node) => node.target.flat().join(' ')),
    }));
  const newViolations = severe
    .map((violation) => ({
      ...violation,
      targets: violation.targets.filter((target) => !knownKeys.has(keyOf(violation.id, target))),
    }))
    .filter(({ targets }) => targets.length > 0)
    .map((violation) => ({
      ...violation,
      count: violation.targets.length,
      targets: violation.targets.slice(0, TARGETS_KEPT),
    }));
  return { newViolations, keys: severe.flatMap(({ id, targets }) => targets.map((target) => keyOf(id, target))) };
}
