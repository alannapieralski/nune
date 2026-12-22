import AxeBuilder from '@axe-core/playwright';
import type { NodeResult, Result } from 'axe-core';
import type { Page } from 'playwright-core';

type AxeViolation = {
  id: string;
  impact: string;
  help: string;
  targets: string[];
  count: number;
};
type AxeReport = {
  newViolations: AxeViolation[];
  keys: string[];
};
type SevereViolation = Omit<AxeViolation, 'count'>;

const REPORTED_IMPACTS = ['serious', 'critical'];
const TARGETS_KEPT = 3;

function keyOf(id: string, target: string): string {
  return `${id} ${target}`;
}

function isSevere({ impact }: Result): boolean {
  return REPORTED_IMPACTS.includes(String(impact));
}

/** The CSS selector of an element, through any frames and shadow roots it is in. */
function selectorOf(node: NodeResult): string {
  const selectors = node.target.flat();

  return selectors.join(' ');
}

function toViolation({ id, impact, help, nodes }: Result): SevereViolation {
  return {
    id,
    impact: String(impact),
    help,
    targets: nodes.map(selectorOf),
  };
}

async function findSevereViolations(page: Page): Promise<SevereViolation[]> {
  const builder = new AxeBuilder({
    page,
  });

  const { violations } = await builder.analyze();
  const severe = violations.filter(isSevere);

  return severe.map(toViolation);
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
  runAxe,
  type AxeViolation,
};
