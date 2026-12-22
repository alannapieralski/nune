import { EXIT, UsageError } from '../core/errors.js';
import { addStamp, STOPPED, unmarkedStages } from '../core/run_log.js';
import { requireRun, type Command } from './command.js';

const IMPLEMENT = 'implement';
const STAGES_BEFORE_IMPLEMENT = ['context', 'research', 'plan', 'gate-1'];

const isStageName = (stage: string) => /^[a-z0-9-]+$/.test(stage) && stage !== STOPPED;

export const stage: Command = ({ run, args: [name = ''] }) => {
  const { runDir } = requireRun(run);
  if (!isStageName(name)) throw new UsageError('Usage: nune stage <name> (lower case letters, digits and -)');
  const unmarked = name === IMPLEMENT ? unmarkedStages(runDir, STAGES_BEFORE_IMPLEMENT) : [];
  addStamp(runDir, name);
  const warning = unmarked.length > 0
    ? ` Warning: ${unmarked.join(', ')} never marked, so their time is counted under another stage.`
    : '';
  return {
    exitCode: EXIT.ok,
    summary: `Stage ${name} started.${warning}`,
    results: { stage: name, unmarked },
    next: 'Carry on with the stage.',
  };
};
