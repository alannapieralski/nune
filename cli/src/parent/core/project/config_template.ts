import type { StarterConfig } from '../stack.js';
import { DEFAULT_FULL_WIDTHS, DEFAULT_TOLERANCE, DEFAULT_WIDTHS } from './defaults.js';

type ProjectSketch = {
  file: string;
  name: string;
  root: string;
  type: string;
  checks: Record<string, string>;
  stackLines?: StarterConfig;
};

const GENERIC_CHECK_LINES = ['checks: {}', '# checks:', '#   eslint: { cmd: "npx eslint {files}", cwd: ".", timeout: 300 }'];

function checkLines({ checks, stackLines }: ProjectSketch): string[] {
  const commands = Object.entries(checks);

  if (commands.length === 0) {
    return stackLines?.checkLines ?? GENERIC_CHECK_LINES;
  }

  const lines = commands.map(([name, command]) => `  ${name}: { cmd: ${JSON.stringify(command)}, cwd: "." }`);

  return ['checks:', ...lines];
}

function widthsLine(): string {
  const defaultWidths = DEFAULT_WIDTHS.join(', ');
  const fullWidths = DEFAULT_FULL_WIDTHS.join(', ');

  return `widths: { default: [${defaultWidths}], full: [${fullWidths}] }`;
}

/** A starter project config, with a commented example for each setting nune could not detect. */
function renderConfig(sketch: ProjectSketch): string {
  const lines = [
    `# ${sketch.file}`,
    `name: ${sketch.name}`,
    `roots: [${JSON.stringify(sketch.root)}]   # worktrees of this repo match too`,
    `type: ${sketch.type}                          # drupal | vue-app | npm-package`,
    '# baseUrl: http://localhost:8080      # TODO: set the local site URL',
    '# ignoreHttpsErrors: true             # local self-signed certificate only',
    ...(sketch.stackLines?.settingLines ?? []),
    ...checkLines(sketch),
    widthsLine(),
    'pages:',
    '  home: /',
    '# mask: [".cookie-banner", "iframe", "canvas"]   # left out of screenshots and compare',
    `# tolerance: ${DEFAULT_TOLERANCE}                    # share of pixels that may differ in --compare`,
    '# ignoreErrors: ["known console message or URL"]',
    '',
  ];

  return lines.join('\n');
}

export {
  renderConfig,
};
