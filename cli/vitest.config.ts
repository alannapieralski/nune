import { defineConfig } from 'vitest/config';

const phpAsText = {
  name: 'php-as-text',
  transform(code: string, id: string) {
    if (id.endsWith('.php')) {
      return `export default ${JSON.stringify(code)};`;
    }
  },
};

export default defineConfig({
  plugins: [phpAsText],
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/support/build_cli.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    maxWorkers: 6,
    minWorkers: 1,
    maxConcurrency: 8,
  },
});
