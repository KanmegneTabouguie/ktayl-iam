import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

/**
 * L2 integration config — runs the `*.int-spec.ts` suites against a REAL ephemeral PostgreSQL
 * (testcontainers): the NestJS app boots, the actual migrations run, and the business services are
 * exercised against real SQL/constraints. Separate from the unit config (which excludes these).
 * One shared container per file → no parallelism; generous timeouts for container startup + migrations.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.int-spec.ts'],
    setupFiles: ['./test/integration/env-setup.ts'], // sets REQUIRED env before AppModule is imported
    testTimeout: 60_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
