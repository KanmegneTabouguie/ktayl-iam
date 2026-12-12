import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';

/**
 * The API **contract** version — deliberately decoupled from the app release version (version.txt). The
 * contract is stable while the app patches/releases; tying it to the release version would make every
 * release change openapi.json and trip the CI drift check. Bump this only on a real API-contract change.
 */
const API_CONTRACT_VERSION = '1.0.0';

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
    .setVersion(API_CONTRACT_VERSION)
    .addCookieAuth('connect.sid', { type: 'apiKey', in: 'cookie' }, 'session')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'workload-token')
    .build();
  return SwaggerModule.createDocument(app, config);
}
