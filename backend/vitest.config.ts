import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Only run unit tests by default — staging integration tests use vitest.staging.config.ts
    include: ['test/**/*.test.ts'],
    exclude: ['test/staging/**', '**/node_modules/**'],
  },
});
