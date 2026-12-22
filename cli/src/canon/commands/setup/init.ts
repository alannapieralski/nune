import type { Stack } from '../../core/stack.js';
import { textFlag, type Flags } from '../../core/args.js';
import type { CommandOutcome } from '../../core/command.js';
import { EXIT } from '../../core/errors.js';
import { writeStarterConfig } from '../../core/project/init.js';

function init(flags: Flags, stack: Stack): CommandOutcome {
  const created = writeStarterConfig({
    cwd: process.cwd(),
    requestedName: textFlag(flags, 'name'),
    canOverwrite: flags.force === true,
    stack,
  });

  return {
    exitCode: EXIT.ok,
    summary: `Wrote ${created.file} (type ${created.type}).`,
    results: created,
    next: 'Edit the file: set baseUrl and pages, then run `nune start <KEY>`.',
    owner: {
      project: created.name,
    },
  };
}

export {
  init,
};
