import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';

/** The release version from the repo-root version.txt (release-please owned); fallbacks keep it resilient. */
function apiVersion(): string {
  try {
    return readFileSync(resolve(process.cwd(), '../version.txt'), 'utf8').trim() || '0.1.8';
  } catch {
    return process.env.npm_package_version ?? '0.1.8';
  }
}

/**
 * The OpenAPI contract for the ktayl-IAM API (SA artefact #8). Built once here and reused by:
 *  - main.ts → serves Swagger UI at `/api/docs` + the JSON at `/api/docs-json`;
 *  - scripts/generate-openapi.ts → writes the committed `api/openapi.json` (drift-checked in CI);
 *  - the L3 contract tests → the spec the live responses are validated against.
 * DTO/response schemas are inferred by the @nestjs/swagger CLI plugin (nest-cli.json) at build time.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('ktayl-IAM API')
    .setDescription(
      'Access-governance API (NestJS) for ktayl-solution: per-application roles, dual-approval access ' +
        'requests provisioned into Authentik, service accounts, PIM, SoD, recertification, SCIM, and ' +
        'workload/agent authorization. Most endpoints require an authenticated admin session; the ' +
        'workload plane uses an OAuth2 client-credentials bearer token.',
    )
    .setVersion(apiVersion())
    .addCookieAuth('connect.sid', { type: 'apiKey', in: 'cookie' }, 'session')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'workload-token')
    .build();
  return SwaggerModule.createDocument(app, config);
}
