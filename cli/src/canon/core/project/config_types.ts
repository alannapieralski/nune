type CheckDefinition = {
  cmd: string;
  cwd?: string;
  timeout?: number;
  ext?: string[];
  newLinesOnly?: boolean;
};
type RuleDefinition = {
  name: string;
  ext: string[];
  pattern: string;
  message: string;
};
type ProjectConfig = {
  name: string;
  roots: string[];
  type?: string;
  baseUrl?: string;
  ignoreHttpsErrors?: boolean;
  browserPath?: string;
  checks?: Record<string, CheckDefinition>;
  widths?: {
    default?: number[];
    full?: number[];
  };
  pages?: Record<string, string>;
  components?: Record<string, string[]>;
  mask?: string[];
  tolerance?: number;
  ignoreErrors?: string[];
  rules?: RuleDefinition[];
  exclude?: string[];
};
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
