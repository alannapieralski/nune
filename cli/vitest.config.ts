import { defineConfig } from 'vitest/config';

export default defineConfig({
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
