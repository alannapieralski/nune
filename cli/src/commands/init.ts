import { textFlag, type Flags } from '../core/args.js';
import { EXIT } from '../core/errors.js';
import { writeStarterConfig } from '../core/init.js';
import type { CommandOutcome } from './command.js';

export function init(flags: Flags): CommandOutcome {
  const created = writeStarterConfig(process.cwd(), textFlag(flags, 'name'), flags.force === true);
  return {
    exitCode: EXIT.ok,
    summary: `Wrote ${created.file} (type ${created.type}).`,
    results: created,
    next: 'Edit the file: set baseUrl and pages, then run `nune start <KEY>`.',
    owner: { project: created.name },
  };
}
