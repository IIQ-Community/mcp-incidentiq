import { defineConfig } from 'vitest/config';

// Scope discovery to the unit suite so the disabled tests/e2e/* are never loaded.
// tests/setup.ts provides the global test setup (env vars + console.error stub).
//
// Coverage counts every src file, loaded or not. The gates sit about 1.5 points below the
// 2026-11-29 measurement (statements 96.82, branches 89.68, functions 97.89, lines 96.72),
// so they catch a real regression without failing on normal change.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'lcov'],
      thresholds: {
        statements: 95,
        branches: 87,
        functions: 95,
        lines: 95,
      },
    },
  },
});
