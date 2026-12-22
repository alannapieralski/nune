import type { Project } from '../../core/config.js';
import { ConfigError, GuardrailError } from '../../core/errors.js';
import { isLocalUrl } from '../../core/guard.js';
import { drush, lastLineOf } from './drush.js';

export function createLoginLink(project: Project, user: string): string {
  const options = [`--name=${user}`, `--uri=${project.config.baseUrl}`, '--no-browser'];
  const { exitCode, stdout, stderr } = drush(project, ['user:login', ...options]);
  const link = lastLineOf(stdout.toString());
  if (exitCode !== 0 || !/^https?:\/\//.test(link)) {
    throw new ConfigError(`No login link for "${user}": ${lastLineOf(stderr) || 'drush returned no URL'}`);
  }
  if (!isLocalUrl(link)) throw new GuardrailError('Refused: the login link is not on a local host.');
  return link;
}
