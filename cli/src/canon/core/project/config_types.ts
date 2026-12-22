import type { z } from 'zod';
import type { checkSchema, projectConfigSchema, ruleSchema } from './config_schema.js';

type CheckDefinition = z.infer<typeof checkSchema>;
type RuleDefinition = z.infer<typeof ruleSchema>;
type ProjectConfig = z.infer<typeof projectConfigSchema>;
type Project = {
  config: ProjectConfig;
  repoRoot: string;
};

export {
  type CheckDefinition,
  type Project,
  type ProjectConfig,
  type RuleDefinition,
};
