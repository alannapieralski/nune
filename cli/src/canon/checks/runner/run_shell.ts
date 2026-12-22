import { spawn, type ChildProcess } from 'node:child_process';
import { COMMAND_NOT_RUN_EXIT_CODE, MS_PER_SECOND } from '../../core/limits.js';

type ShellResult = {
  exitCode: number | null;
  output: string;
  hasTimedOut: boolean;
};

const MAX_OUTPUT_LENGTH = 400_000;
const KEPT_OUTPUT_LENGTH = 200_000;
const SINGLE_QUOTE = /'/g;

function shellQuote(text: string): string {
  const escaped = text.replace(SINGLE_QUOTE, "'\\''");

  return `'${escaped}'`;
}

function appendOutput(output: string, chunk: Buffer): string {
  const longer = output + chunk.toString();

  if (longer.length > MAX_OUTPUT_LENGTH) {
    return longer.slice(-KEPT_OUTPUT_LENGTH);
  }

  return longer;
}

/** Kills a detached child with everything it started. */
function killGroup(child: ChildProcess): void {
  if (child.pid === undefined) {
    return;
  }

  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    child.kill('SIGKILL');
  }
}

function spawnShell(command: string, cwd: string) {
  return spawn(command, {
    cwd,
    shell: true,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      FORCE_COLOR: '0',
      CI: '1',
    },
  });
}

function runShell(command: string, cwd: string, timeoutSeconds: number): Promise<ShellResult> {
  return new Promise((done) => {
    const child = spawnShell(command, cwd);
    let output = '';
    let hasTimedOut = false;

    function collect(chunk: Buffer): void {
      output = appendOutput(output, chunk);
    }

    function stopSlowCommand(): void {
      hasTimedOut = true;
      killGroup(child);
    }

    const timer = setTimeout(stopSlowCommand, timeoutSeconds * MS_PER_SECOND);

    function finish(result: ShellResult): void {
      clearTimeout(timer);
      done(result);
    }

    child.stdout.on('data', collect);
    child.stderr.on('data', collect);

    child.on('close', (exitCode) => finish({
      exitCode,
      output,
      hasTimedOut,
    }));

    child.on('error', (error) => {
      finish({
        exitCode: COMMAND_NOT_RUN_EXIT_CODE,
        output: String(error),
        hasTimedOut: false,
      });
    });
  });
}

export {
  runShell,
  shellQuote,
  type ShellResult,
};
