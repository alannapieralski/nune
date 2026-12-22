import { z } from 'zod';
import { ConfigError } from '../../canon/core/errors.js';
import type { Project, ProjectConfig } from '../../canon/core/project/config_types.js';

const drupalSettings = z.looseObject({
  container: z.string().optional(),
  configSync: z.string().optional(),
});

type DrupalConfig = ProjectConfig & z.infer<typeof drupalSettings>;

function drupalConfig({ config }: Project): DrupalConfig {
  const parsed = drupalSettings.safeParse(config);

  if (!parsed.success) {
    throw new ConfigError(`Invalid Drupal settings in the project config:\n${z.prettifyError(parsed.error)}`);
  }

  return {
    ...config,
    ...parsed.data,
  };
}

export {
  drupalConfig,
  type DrupalConfig,
};
