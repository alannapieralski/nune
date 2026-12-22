import AxeBuilder from '@axe-core/playwright';
import type { Page } from 'playwright-core';

type AxeViolation = {
  id: string;
  impact: string;
  help: string;
  targets: string[];
  count: number
};
type AxeReport = {
  newViolations: AxeViolation[];
  keys: string[]
};
type SevereViolation = Omit<AxeViolation, 'count'>;

const REPORTED_IMPACTS = ['serious', 'critical'];
const TARGETS_KEPT = 3;

function keyOf(id: string, target: string): string {
  return `${id} ${target}`;
}

async function findSevereViolations(page: Page): Promise<SevereViolation[]> {
  const { violations } = await new AxeBuilder({
    page,
  }).analyze();
  const severe = violations.filter(({ impact }) => REPORTED_IMPACTS.includes(String(impact)));

  return severe.map(({ id, impact, help, nodes }) => {
    const targets = nodes.map((node) => node.target.flat().join(' '));

    return {
      id,
      impact: String(impact),
      help,
      targets,
    };
  });
}

function withoutKnownTargets(violations: SevereViolation[], knownKeys: Set<string>): AxeViolation[] {
  const remaining = violations.map((violation) => {
    const targets = violation.targets.filter((target) => !knownKeys.has(keyOf(violation.id, target)));

    return {
      ...violation,
      targets,
    };
  });
  const stillPresent = remaining.filter(({ targets }) => targets.length > 0);

  return stillPresent.map((violation) => {
    const targets = violation.targets.slice(0, TARGETS_KEPT);

    return {
      ...violation,
      count: violation.targets.length,
      targets,
    };
  });
}

/** Finds serious accessibility problems. Those already known are left out of newViolations, but not of keys. */
async function runAxe(page: Page, knownKeys: Set<string> = new Set()): Promise<AxeReport> {
  const severe = await findSevereViolations(page);
  const keys = severe.flatMap(({ id, targets }) => targets.map((target) => keyOf(id, target)));

  return {
    newViolations: withoutKnownTargets(severe, knownKeys),
    keys,
  };
}

export {
  runAxe, type AxeViolation,
};
