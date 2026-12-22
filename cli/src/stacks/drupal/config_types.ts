import type { Project, ProjectConfig } from '../../canon/core/project/config_types.js';

type DrupalConfig = ProjectConfig & {
  container?: string;
  configSync?: string;
};

function drupalConfig({ config }: Project): DrupalConfig {
  return config;
}

export {
  drupalConfig,
  type DrupalConfig,
};
