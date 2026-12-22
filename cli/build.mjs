import { build } from 'esbuild';
import { chmodSync } from 'node:fs';

await build({
  entryPoints: ['src/cli.ts'],
  outfile: 'dist/nune.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  banner: {
    js: '#!/usr/bin/env node',
  },
  packages: 'external',
  loader: {
    '.php': 'text',
  },
});

chmodSync('dist/nune.js', 0o755);
