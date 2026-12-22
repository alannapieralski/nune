import { spawn, type ChildProcess } from 'node:child_process';

export type ShellResult = { exitCode: number | null; output: string; hasTimedOut: boolean };

const MAX_OUTPUT_LENGTH = 400_000;
const KEPT_OUTPUT_LENGTH = 200_000;
const COMMAND_NOT_RUN = 127;

export const shellQuote = (text: string) => `'${text.replace(/'/g, "'\\''")}'`;

function appendOutput(output: string, chunk: Buffer): string {
  const longer = output + chunk.toString();
  return longer.length > MAX_OUTPUT_LENGTH ? longer.slice(-KEPT_OUTPUT_LENGTH) : longer;
}

/** Kills a detached child with everything it started. */
function killGroup(child: ChildProcess): void {
  if (child.pid === undefined) return;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    child.kill('SIGKILL');
  }
}

export function runShell(command: string, cwd: string, timeoutSeconds: number): Promise<ShellResult> {
  return new Promise((done) => {
    const child = spawn(command, {
      cwd,
      shell: true,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0', CI: '1' },
    });
    let output = '';
    let hasTimedOut = false;
    const collect = (chunk: Buffer) => {
      output = appendOutput(output, chunk);
    };
    const timer = setTimeout(() => {
      hasTimedOut = true;
      killGroup(child);
    }, timeoutSeconds * 1000);
    const finish = (result: ShellResult) => {
      clearTimeout(timer);
      done(result);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('close', (exitCode) => finish({ exitCode, output, hasTimedOut }));
    child.on('error', (error) => finish({ exitCode: COMMAND_NOT_RUN, output: String(error), hasTimedOut: false }));
  });
}
