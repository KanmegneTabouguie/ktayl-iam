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
    // L2 (`*.int-spec.ts`) + L3 (`*.contract-spec.ts`) also end in `spec.ts`; they need a real DB
    // (testcontainers) and run under their own configs, NOT this unit run.
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.int-spec.ts',
      '**/*.contract-spec.ts',
      '**/*.e2e-spec.ts',
    ],
  },
});
