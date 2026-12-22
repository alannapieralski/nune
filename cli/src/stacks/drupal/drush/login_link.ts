import { ConfigError, GuardrailError } from '../../../canon/core/errors.js';
import { isHttpUrl, isLocalUrl } from '../../../canon/core/guard.js';
import type { Project } from '../../../canon/core/project/config_types.js';
import { lastLineOf } from '../../../canon/core/text/text.js';
import { runDrush } from './drush.js';

function createLoginLink(project: Project, user: string): string {
  const options = [`--name=${user}`, `--uri=${project.config.baseUrl}`, '--no-browser'];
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
