import { execFileSync } from 'node:child_process';
import { CLI_ROOT } from './paths.js';

export default function buildCli() {
  execFileSync('node', ['build.mjs'], {
    cwd: CLI_ROOT,
    stdio: 'inherit',
  });
}
