export type ProjectSketch = {
  file: string;
  name: string;
  root: string;
  type: string;
  container: string;
  checks: Record<string, string>;
};

const PHP_EXTENSIONS = '[php, module, install, theme]';

function checkLines({ type, container, checks }: ProjectSketch): string[] {
  const commands = Object.entries(checks);
  if (commands.length > 0) {
    return ['checks:', ...commands.map(([name, cmd]) => `  ${name}: { cmd: ${JSON.stringify(cmd)}, cwd: "." }`)];
  }
  if (type === 'drupal') {
    const phpcs = `${container ? `${container} ` : ''}vendor/bin/phpcs --standard=Drupal --report=emacs {files}`;
    return [
      'checks:',
      `  phpcs: { cmd: "${phpcs}", ext: ${PHP_EXTENSIONS}, newLinesOnly: true }`,
      '#   eslint: { cmd: "npx eslint --max-warnings 0 {files}", cwd: "docroot/themes/custom/<theme>/framework", ext: [js, vue], newLinesOnly: true }',
    ];
  }
  return ['checks: {}', '# checks:', '#   eslint: { cmd: "npx eslint {files}", cwd: ".", timeout: 300 }'];
}

function containerLines({ type, container }: ProjectSketch): string[] {
  if (type !== 'drupal') return [];
  return [`container: ${JSON.stringify(container)}   # prefix for drush and tests, "" to run on this machine`];
}

/** A starter project config, with a commented example for each setting nune could not detect. */
export function renderConfig(sketch: ProjectSketch): string {
  return [
    `# ${sketch.file}`,
    `name: ${sketch.name}`,
    `roots: [${JSON.stringify(sketch.root)}]   # worktrees of this repo match too`,
    `type: ${sketch.type}                          # drupal | vue-app | npm-package`,
    '# baseUrl: http://localhost:8080      # TODO: set the local site URL',
    '# ignoreHttpsErrors: true             # local self-signed certificate only',
    ...containerLines(sketch),
    ...checkLines(sketch),
    'widths: { default: [375, 1280], full: [375, 768, 1024, 1280, 1440] }',
    'pages:',
    '  home: /',
    '# mask: [".cookie-banner", "iframe", "canvas"]   # left out of screenshots and compare',
    '# tolerance: 0.001                    # share of pixels that may differ in --compare',
    '# ignoreErrors: ["known console message or URL"]',
    '',
  ].join('\n');
}
