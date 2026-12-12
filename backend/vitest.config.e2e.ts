import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

/**
 * L4 E2E / smoke config — a full happy-path journey through the real HTTP API, booted against a real
 * ephemeral Postgres (testcontainers). Same setup as L2/L3 (env setupFile + container timeouts + no
 * parallelism); the unit run excludes `*.e2e-spec.ts`.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    setupFiles: ['./test/integration/env-setup.ts'],
    testTimeout: 60_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
