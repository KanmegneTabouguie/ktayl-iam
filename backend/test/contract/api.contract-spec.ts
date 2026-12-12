import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import Ajv, { type ValidateFunction } from 'ajv';
import { startIntegrationApp, stopIntegrationApp, type IntegrationApp } from '../integration/harness.js';
import { ServiceAccount } from '../../src/service-accounts/entities/service-account.entity.js';
import { WorkloadService } from '../../src/workload/workload.service.js';

/**
 * L3 contract — asserts the LIVE responses conform to the committed OpenAPI contract (`api/openapi.json`).
 * The consumer here is an agent/M2M client of the workload plane (@Public + bearer token), reachable
 * without a human session. Each response body is validated against its OpenAPI schema via ajv, plus the
 * status-code contract (400 on a bad body, 401 on bad creds / no token, 403 out-of-scope).
 */
const openapi = JSON.parse(
  readFileSync(resolve(process.cwd(), 'api/openapi.json'), 'utf8'),
) as Record<string, unknown>;

const ajv = new Ajv({ strict: false, allErrors: true });
ajv.addSchema(openapi, 'openapi.json');
function validator(schemaName: string): ValidateFunction {
  return ajv.compile({ $ref: `openapi.json#/components/schemas/${schemaName}` });
}
function expectConforms(body: unknown, schemaName: string): void {
  const validate = validator(schemaName);
  const ok = validate(body);
  if (!ok) throw new Error(`response does not conform to ${schemaName}: ${ajv.errorsText(validate.errors)}`);
  expect(ok).toBe(true);
}

describe('L3 contract — live responses conform to the OpenAPI spec', () => {
  let ctx: IntegrationApp;
  let http: ReturnType<typeof request>;
  let clientId: string;
  let clientSecret: string;

  beforeAll(async () => {
    ctx = await startIntegrationApp();
    http = request(ctx.app.getHttpServer());
    const repo = ctx.ds.getRepository(ServiceAccount);
    const sa = await repo.save(
      repo.create({
        name: 'zz-int-agent',
        displayName: 'ZZ Int Agent',
        type: 'automation',
        ownerMatricule: '900006',
        status: 'active',
        createdBy: '900001',
        scopes: ['contracts:read'],
        groupRefs: [],
      }),
    );
    ({ clientId, clientSecret } = await ctx.app.get(WorkloadService).mintCredential(sa.id, '900001'));
  });
  afterAll(async () => stopIntegrationApp(ctx));

  it('GET /api/health → 200', async () => {
    await http.get('/api/health').expect(200);
  });

  it('POST /api/oauth/token rejects a bad grant_type with 400 (request contract)', async () => {
    await http
      .post('/api/oauth/token')
      .send({ grant_type: 'password', client_id: 'x', client_secret: 'y' })
      .expect(400);
  });

  it('POST /api/oauth/token rejects unknown credentials with 401', async () => {
    await http
      .post('/api/oauth/token')
      .send({ grant_type: 'client_credentials', client_id: 'nope', client_secret: 'nope' })
      .expect(401);
  });

  it('POST /api/oauth/token issues a token whose body conforms to TokenResponseDto', async () => {
    const res = await http
      .post('/api/oauth/token')
      .send({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret })
      .expect(200);
    expectConforms(res.body, 'TokenResponseDto');
    expect(res.body.token_type).toBe('Bearer');
    expect(res.body.scope).toBe('contracts:read');
  });

  it('GET /api/workload/contracts (in-scope token) → 200 conforming to WorkloadContractsResponseDto', async () => {
    const tok = await http
      .post('/api/oauth/token')
      .send({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret });
    const res = await http
      .get('/api/workload/contracts')
      .set('Authorization', `Bearer ${tok.body.access_token}`)
      .expect(200);
    expectConforms(res.body, 'WorkloadContractsResponseDto');
  });

  it('GET /api/workload/contracts without a token → 401', async () => {
    await http.get('/api/workload/contracts').expect(401);
  });

  it('GET /api/workload/contracts with an out-of-scope token → 403', async () => {
    const tok = await http.post('/api/oauth/token').send({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
      scope: 'salaries:write', // not granted → empty effective scope
    });
    await http
      .get('/api/workload/contracts')
      .set('Authorization', `Bearer ${tok.body.access_token}`)
      .expect(403);
  });
});
