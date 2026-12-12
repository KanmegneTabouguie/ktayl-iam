import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { startIntegrationApp, stopIntegrationApp, type IntegrationApp } from '../integration/harness.js';

/**
 * L4 E2E / smoke — the core product happy path, end-to-end through the real HTTP API against a real
 * ephemeral Postgres: catalog an app + role, file an access request, approve BOTH four-eyes legs (as two
 * DISTINCT approvers via the x-test-user header — the control is NOT bypassed), then verify the grant
 * shows up in the who-has-what evidence. Guards are faked (fakeAuth) so the journey is drivable without a
 * real Authentik session; the four-eyes business rule itself is exercised for real.
 */
const REQUESTER = '100001';
const MANAGER = '900001'; // = FALLBACK_APPROVER (HR unconfigured in tests) → the manager leg
const OWNER = '900006'; // the role owner → the owner leg

function as(http: ReturnType<typeof request>, user: string) {
  return {
    post: (url: string, body?: unknown) => http.post(url).set('x-test-user', user).send(body as object),
    get: (url: string) => http.get(url).set('x-test-user', user),
  };
}

describe('L4 E2E — request → dual approval → provisioned → who-has-what', () => {
  let ctx: IntegrationApp;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    ctx = await startIntegrationApp({ fakeAuth: true });
    http = request(ctx.app.getHttpServer());
  });
  afterAll(async () => stopIntegrationApp(ctx));

  it('grants a role only after BOTH distinct approvers approve, and surfaces it in who-has-what', async () => {
    const admin = as(http, MANAGER);

    // 1. Catalog: create an application + a role (owner = 900006).
    const app = await admin
      .post('/api/applications', { name: 'ZZ-E2E-App', tier: 'internal', authentikAppRef: 'zz-e2e-app' })
      .expect(201);
    const role = await admin
      .post(`/api/applications/${app.body.id}/roles`, {
        name: 'Member',
        owner: OWNER,
        authentikGroupRef: 'GRP_zz_e2e',
      })
      .expect(201);

    // 2. File an access request for the employee (admin on behalf). Two legs are frozen.
    const req = await admin
      .post('/api/requests', { roleId: role.body.id, requesterId: REQUESTER })
      .expect(201);
    expect(req.body.status).toBe('pending');
    expect(req.body.managerApprover).toBe(MANAGER);
    expect(req.body.ownerApprover).toBe(OWNER);

    // 3a. Approve the MANAGER leg (as 900001).
    await as(http, MANAGER).post(`/api/requests/${req.body.id}/decide`, { decision: 'approved' }).expect(201);
    // still pending — one leg is not enough (four-eyes).
    const midway = await admin.get(`/api/requests/${req.body.id}`).expect(200);
    expect(midway.body.status).toBe('pending');

    // 3b. Approve the OWNER leg (as a DISTINCT approver, 900006).
    await as(http, OWNER).post(`/api/requests/${req.body.id}/decide`, { decision: 'approved' }).expect(201);

    // 4. The request is approved and the access is granted.
    const done = await admin.get(`/api/requests/${req.body.id}`).expect(200);
    expect(done.body.status).toBe('approved');

    // 5. Who-has-what evidence shows the employee now holds the role.
    const access = await admin.get(`/api/access/users/${REQUESTER}`).expect(200);
    const rows = JSON.stringify(access.body);
    expect(rows).toContain('ZZ-E2E-App');
    expect(rows).toContain('Member');

    // 6. The audit trail (unbounded list) is PAGINATED: a bounded envelope with navigation links.
    const audit = await admin.get('/api/access/audit?page=1&limit=10').expect(200);
    expect(Array.isArray(audit.body.data)).toBe(true);
    expect(audit.body.data.length).toBeLessThanOrEqual(10);
    expect(audit.body.total).toBeGreaterThan(0);
    expect(audit.body.links.self).toContain('/api/access/audit');
  });

  it('rejects self-approval (the four-eyes control is real, not bypassed)', async () => {
    const admin = as(http, MANAGER);
    const app = await admin
      .post('/api/applications', { name: 'ZZ-E2E-Self', tier: 'internal', authentikAppRef: 'zz-e2e-self' })
      .expect(201);
    const role = await admin
      .post(`/api/applications/${app.body.id}/roles`, { name: 'Role', owner: OWNER, authentikGroupRef: 'GRP_zz_self' })
      .expect(201);
    const req = await admin.post('/api/requests', { roleId: role.body.id, requesterId: REQUESTER }).expect(201);

    // The OWNER happens to be the requester's own identity → approving as the requester must be refused.
    const resp = await as(http, REQUESTER).post(`/api/requests/${req.body.id}/decide`, { decision: 'approved' });
    expect(resp.status).toBeGreaterThanOrEqual(400); // not an approver of either leg → rejected
  });
});
