import { ConfigError, GuardrailError } from '../../../canon/core/errors.js';
import { isHttpUrl, isLocalUrl } from '../../../canon/core/guard.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { lastLineOf } from '../../../canon/core/text/text.js';
import { fixtureUserId } from '../fixtures/fixtures.js';
import { runDrush } from './drush.js';

/** Names the user to drush: a user fixture of this run by its id, anyone else by username. */
function userOption(runDir: string, user: string): string {
  const id = fixtureUserId(runDir, user);

  if (id !== undefined) {
    return `--uid=${id}`;
  }

  return `--name=${user}`;
}

function createLoginLink(project: Project, runDir: string, user: string): string {
  const options = [userOption(runDir, user), `--uri=${project.config.baseUrl}`, '--no-browser'];
  const { exitCode, stdout, stderr } = runDrush(project, ['user:login', ...options]);
  const link = lastLineOf(stdout.toString());

  if (exitCode !== 0 || !isHttpUrl(link)) {
    const reason = lastLineOf(stderr) || 'drush returned no URL';
    throw new ConfigError(`No login link for "${user}": ${reason}`);
  }

  if (!isLocalUrl(link)) {
    throw new GuardrailError('Refused: the login link is not on a local host.');
  }

  return link;
}

export {
  createLoginLink,
};
