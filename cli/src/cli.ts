import { isPretty, runCommandLine } from './canon/commands/run_command_line.js';
import { printReport } from './canon/core/report/print_report.js';
import { drupalStack } from './stacks/drupal/stack.js';

const FIRST_USER_ARGUMENT = 2;

const commandLineArguments = process.argv.slice(FIRST_USER_ARGUMENT);
const report = await runCommandLine(commandLineArguments, drupalStack);

printReport(report, isPretty(commandLineArguments, drupalStack));
process.exitCode = report.outcome.exitCode;
