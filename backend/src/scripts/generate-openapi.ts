/**
 * Generates the committed OpenAPI contract `api/openapi.json` (SA artefact #8). Runs against the BUILT
 * output (so the @nestjs/swagger CLI plugin metadata is present) in **preview mode** — Nest explores the
 * routes/DTOs for introspection WITHOUT instantiating providers, so no database/Authentik is needed.
 *
 * Usage: `npm run build && npm run openapi:gen` (CI runs it + git-diff-checks for drift).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

// REQUIRED env (no .env in CI) — set BEFORE AppModule loads. Dynamic imports below keep this first.
const DUMMY_ENV: Record<string, string> = {
  SESSION_SECRET: 'openapi-gen',
  AUTHENTIK_ISSUER: 'http://localhost:9100/application/o/ktayl-iam/',
  AUTHENTIK_AUTH_URL: 'http://localhost:9100/application/o/authorize/',
  AUTHENTIK_TOKEN_URL: 'http://localhost:9100/application/o/token/',
  AUTHENTIK_USERINFO_URL: 'http://localhost:9100/application/o/userinfo/',
  AUTHENTIK_CLIENT_ID: 'openapi-gen',
  AUTHENTIK_CLIENT_SECRET: 'openapi-gen',
  AUTHENTIK_CALLBACK_URL: 'http://localhost:3000/api/auth/callback',
  DATABASE_HOST: 'localhost',
  DATABASE_PORT: '5432',
  DATABASE_USER: 'openapi-gen',
  DATABASE_PASSWORD: 'openapi-gen',
  DATABASE_NAME: 'openapi-gen',
};
for (const [k, v] of Object.entries(DUMMY_ENV)) process.env[k] ??= v;

const { NestFactory } = await import('@nestjs/core');
const { AppModule } = await import('../app.module.js');
const { buildOpenApiDocument } = await import('../openapi.js');

const app = await NestFactory.create(AppModule, { preview: true, logger: false });
const document = buildOpenApiDocument(app);
await app.close();

const outDir = resolve(process.cwd(), 'api');
mkdirSync(outDir, { recursive: true });
const outFile = resolve(outDir, 'openapi.json');
writeFileSync(outFile, JSON.stringify(document, null, 2) + '\n');

const paths = Object.keys(document.paths ?? {}).length;
const schemas = Object.keys(document.components?.schemas ?? {}).length;
// eslint-disable-next-line no-console -- this is a CLI generator, not app code
console.log(`OpenAPI written: ${outFile} (${paths} paths, ${schemas} schemas)`);
process.exit(0);
