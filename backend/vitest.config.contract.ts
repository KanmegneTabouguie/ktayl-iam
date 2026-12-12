import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

/**
 * L3 contract config — boots the real app (testcontainers) and asserts live responses CONFORM to the
 * committed OpenAPI spec (`api/openapi.json`) via supertest + ajv. Separate from unit (which excludes
 * these) and from L2; one shared container per file → no parallelism.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.contract-spec.ts'],
    setupFiles: ['./test/integration/env-setup.ts'],
    testTimeout: 60_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
