type ErrorFormat = {
  tool: string;
  pattern: RegExp;
  defaultRule: string;
};

const TSC = /^(?<file>.+?)\((?<line>\d+),\d+\):\s+error\s+(?<rule>TS\d+):\s+(?<message>.*)$/;
const TSC_PRETTY = /^(?<file>.+?):(?<line>\d+):\d+\s+-\s+error\s+(?<rule>TS\d+):\s+(?<message>.*)$/;
const PHPCS_EMACS = /^(?<file>.+?):(?<line>\d+):\d+:\s+(?:error|warning)\s+-\s+(?<message>.*)$/;
const ESLINT = /^\s+(?<line>\d+):\d+\s+(?:error|warning)\s+(?<message>.*?)\s{2,}(?<rule>[@\w/.-]+)\s*$/;
const ESLINT_WITHOUT_RULE = /^\s+(?<line>\d+):\d+\s+(?:error|warning)\s+(?<message>.*)$/;
const VITEST = /^\s*(?:FAIL|❯)\s+(?<file>\S+\.[cm]?[jt]sx?)(?:\s+>\s+(?<message>.*))?$/;

const ERROR_FORMATS: ErrorFormat[] = [
  {
    tool: 'tsc',
    pattern: TSC,
    defaultRule: '',
  },
  {
    tool: 'tsc --pretty',
    pattern: TSC_PRETTY,
    defaultRule: '',
  },
  {
    tool: 'phpcs --report=emacs',
    pattern: PHPCS_EMACS,
    defaultRule: 'phpcs',
  },
  {
    tool: 'eslint',
    pattern: ESLINT,
    defaultRule: '',
  },
  {
    tool: 'eslint without a rule',
    pattern: ESLINT_WITHOUT_RULE,
    defaultRule: '',
  },
  {
    tool: 'vitest',
    pattern: VITEST,
    defaultRule: 'vitest',
  },
];

export {
  ERROR_FORMATS,
};
