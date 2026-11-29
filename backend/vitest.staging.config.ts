import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['test/staging/global-setup.ts'],
    include: ['test/staging/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    // Run sequentially — staging tests depend on shared state (same user account)
    sequence: {
      concurrent: false,
    },
    reporters: ['default', 'junit'],
    outputFile: {
      junit: 'test-results/staging-results.xml',
    },
  },
});
