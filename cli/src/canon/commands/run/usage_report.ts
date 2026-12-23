import type { Command, CommandOutcome } from '../../core/command.js';
import { EXIT } from '../../core/errors.js';
import { countTickets, readUses, totalFor, type CommandTotal } from '../../core/run/use_log.js';

const NOTHING_RECORDED: CommandOutcome = {
  exitCode: EXIT.ok,
  summary: 'No command use recorded yet.',
  results: [],
  next: 'Commands are counted while a run is active.',
};

function describeTotals(ticketCount: number, totals: CommandTotal[]): string {
  const used = totals.filter(({ calls }) => calls > 0);
  const unused = totals.filter(({ calls }) => calls === 0);
  const usedText = used.map(({ name, tickets, calls }) => `${name} on ${tickets} (${calls} calls)`).join(', ');
  const unusedText = unused.map(({ name }) => name).join(', ') || 'none';

  return `Tickets: ${ticketCount}. Used: ${usedText}. Never used: ${unusedText}.`;
}

/** Shows how many tickets used each command, unused ones included. */
function createUsageCommand(canonNames: string[]): Command {
  return function usage({ stack, project, args: [ticket] }) {
    const allUses = readUses(project.config.name);
    const uses = allUses.filter((use) => ticket === undefined || use.ticket === ticket);

    if (uses.length === 0) {
      return NOTHING_RECORDED;
    }

    const names = [...canonNames, ...Object.keys(stack.commands)];
    const totals = names.map((name) => totalFor(name, uses));

    totals.sort((first, second) => second.tickets - first.tickets || second.calls - first.calls);

    return {
      exitCode: EXIT.ok,
      summary: describeTotals(countTickets(uses), totals),
      results: totals,
      next: 'Work done without nune is not counted.',
    };
  };
}

export {
  createUsageCommand,
};
