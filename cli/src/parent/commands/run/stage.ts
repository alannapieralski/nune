import type { CommandInput, CommandOutcome } from '../../core/command.js';
import { EXIT, UsageError } from '../../core/errors.js';
import { addStamp, STOPPED, unmarkedStages } from '../../core/run/run_log.js';
import { requireRun } from '../command_input.js';

const IMPLEMENT = 'implement';
const STAGES_BEFORE_IMPLEMENT = ['context', 'research', 'plan', 'gate-1'];
const STAGE_NAME_CHARACTERS = /^[a-z0-9-]+$/;

function isStageName(name: string): boolean {
  return STAGE_NAME_CHARACTERS.test(name) && name !== STOPPED;
}

function warningFor(unmarked: string[]): string {
  if (unmarked.length === 0) {
    return '';
  }

  return ` Warning: ${unmarked.join(', ')} never marked, so their time is counted under another stage.`;
}

function stage({ run, args: [name = ''] }: CommandInput): CommandOutcome {
  const { runDir } = requireRun(run);

  if (!isStageName(name)) {
    throw new UsageError('Usage: nune stage <name> (lower case letters, digits and -)');
  }

  let unmarked: string[] = [];

  if (name === IMPLEMENT) {
    unmarked = unmarkedStages(runDir, STAGES_BEFORE_IMPLEMENT);
  }

  addStamp(runDir, name);

  return {
    exitCode: EXIT.ok,
    summary: `Stage ${name} started.${warningFor(unmarked)}`,
    results: {
      stage: name,
      unmarked,
    },
    next: 'Carry on with the stage.',
  };
}

export {
  stage,
};
