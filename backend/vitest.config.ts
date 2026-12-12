import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`.
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    // L2 integration suites (`*.int-spec.ts`) also end in `spec.ts`; they need a real DB
    // (testcontainers) and run under vitest.config.integration.ts, NOT this unit run.
    exclude: ['**/node_modules/**', '**/dist/**', '**/*.int-spec.ts'],
  },
});
