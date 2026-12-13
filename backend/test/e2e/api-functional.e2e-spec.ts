import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { startIntegrationApp, stopIntegrationApp, type IntegrationApp } from '../integration/harness.js';

/**
 * L4 functional API tests — exercise request/response pairs, status codes and data accuracy across the main
 * endpoint families via real HTTP (supertest, fakeAuth admin). Broadens the critical-path e2e to the CRUD
 * surfaces. Each case maps to a cahier-de-recettes line (Bloc 2 / C2.3.1).
 */
describe('L4 functional — endpoint families (status + shape + data)', () => {
  let ctx: IntegrationApp;
  let http: ReturnType<typeof request>;
  const admin = (url: string) => http.get(url).set('x-test-user', '900001');
  const postAdmin = (url: string, body: unknown) =>
    http.post(url).set('x-test-user', '900001').send(body as object);

  beforeAll(async () => {
    ctx = await startIntegrationApp({ fakeAuth: true });
    http = request(ctx.app.getHttpServer());
  });
  afterAll(async () => stopIntegrationApp(ctx));

  it('catalog CRUD: create app + role, then they appear in the collection GETs', async () => {
    const app = await postAdmin('/api/applications', {
      name: 'ZZ-Func-App',
      tier: 'internal',
      authentikAppRef: 'zz-func-app',
    }).expect(201);
    expect(app.body.id).toBeTruthy();
    expect(app.body.name).toBe('ZZ-Func-App');

    const role = await postAdmin(`/api/applications/${app.body.id}/roles`, {
      name: 'Viewer',
      owner: '900006',
      authentikGroupRef: 'GRP_zz_func',
    }).expect(201);

    const list = await admin('/api/applications').expect(200);
    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.some((a: { id: string }) => a.id === app.body.id)).toBe(true);

    const detail = await admin(`/api/applications/${app.body.id}`).expect(200);
    expect(detail.body.name).toBe('ZZ-Func-App');

    const roles = await admin(`/api/applications/${app.body.id}/roles`).expect(200);
    expect(roles.body.some((r: { id: string }) => r.id === role.body.id)).toBe(true);
  });

  it('SoD rules: create a toxic pair, then it appears in the rule list', async () => {
    const app = await postAdmin('/api/applications', {
      name: 'ZZ-Func-SoD',
      tier: 'internal',
      authentikAppRef: 'zz-func-sod',
    }).expect(201);
    const a = await postAdmin(`/api/applications/${app.body.id}/roles`, {
      name: 'Create',
      owner: '900006',
      authentikGroupRef: 'GRP_zz_func_a',
    });
    const b = await postAdmin(`/api/applications/${app.body.id}/roles`, {
      name: 'Approve',
      owner: '900006',
      authentikGroupRef: 'GRP_zz_func_b',
    });
    await postAdmin('/api/sod/rules', {
      roleAId: a.body.id,
      roleBId: b.body.id,
      severity: 'high',
      rationale: 'functional test',
    }).expect(201);

    const rules = await admin('/api/sod/rules').expect(200);
    const found = rules.body.some(
      (r: { roleAId: string; roleBId: string }) =>
        [r.roleAId, r.roleBId].includes(a.body.id) && [r.roleAId, r.roleBId].includes(b.body.id),
    );
    expect(found).toBe(true);
  });

  it('self-service: GET /recertifications/mine returns the reviewer queue (array)', async () => {
    const res = await admin('/api/recertifications/mine').expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('ADR-026 role nomenclature: scoped role gets a unique code, is searchable by code/scope, and is requestable by code', async () => {
    const app = await postAdmin('/api/applications', {
      name: 'ZZ-Func-Intl',
      tier: 'internal',
      authentikAppRef: 'zz-func-intl',
    }).expect(201);
    const role = await postAdmin(`/api/applications/${app.body.id}/roles`, {
      name: 'Underwriter',
      scope: 'fr',
      accessLevel: 'write',
      owner: '900006',
      authentikGroupRef: 'GRP_zz_intl_fr',
    }).expect(201);
    // ADR-026/029: code = ktayl-<scope>-<app>-<role>-<r|w>; accessLevel returned on the role
    expect(role.body.scope).toBe('fr');
    expect(role.body.accessLevel).toBe('write');
    expect(role.body.code).toBe('ktayl-fr-zz-func-intl-underwriter-w');
    // a read role on the same app → its own code with -r + access level
    const readRole = await postAdmin(`/api/applications/${app.body.id}/roles`, {
      name: 'Underwriter Viewer',
      scope: 'fr',
      owner: '900006',
      authentikGroupRef: 'GRP_zz_intl_fr_ro',
    }).expect(201);
    expect(readRole.body.accessLevel).toBe('read'); // derived from the "Viewer" name
    expect(readRole.body.code).toBe('ktayl-fr-zz-func-intl-underwriter-viewer-r');

    // searchable by code fragment + filterable by country/scope
    const byCode = await admin('/api/roles?q=underwriter&scope=fr').expect(200);
    expect(byCode.body.some((r: { code: string }) => r.code === role.body.code)).toBe(true);
    // the scope filter excludes a different country
    const wrongScope = await admin('/api/roles?q=underwriter&scope=de').expect(200);
    expect(wrongScope.body.some((r: { code: string }) => r.code === role.body.code)).toBe(false);
    // ADR-029: the access filter narrows to write-only (the read role is excluded)
    const writeOnly = await admin('/api/roles?q=underwriter&scope=fr&access=write').expect(200);
    expect(writeOnly.body.some((r: { code: string }) => r.code === role.body.code)).toBe(true);
    expect(writeOnly.body.some((r: { code: string }) => r.code === readRole.body.code)).toBe(false);

    // requestable by code (resolves to the same role as requesting by id)
    const req = await postAdmin('/api/requests', {
      roleCode: role.body.code,
      requesterId: '100001',
    }).expect(201);
    expect(req.body.roleId).toBe(role.body.id);

    // unknown code -> 404, neither id nor code -> 400
    await postAdmin('/api/requests', { roleCode: 'ktayl-fr-nope-nope', requesterId: '100001' }).expect(404);
    await postAdmin('/api/requests', { requesterId: '100001' }).expect(400);
  });

  it('ADR-027 deprecation: GET /access/matrix still responds 200 but carries RFC 8594 Deprecation/Sunset/Link headers', async () => {
    const res = await admin('/api/access/matrix').expect(200);
    // still works (within its sunset window) — a deprecated endpoint is NOT a removed endpoint
    expect(res.body).toBeDefined();
    // RFC 8594 signalling
    expect(res.headers['deprecation']).toBeTruthy();
    expect(res.headers['sunset']).toBe('Wed, 30 Jun 2027 00:00:00 GMT');
    expect(res.headers['link']).toContain('rel="successor-version"');
    expect(res.headers['link']).toContain('rel="deprecation"');
    // a non-deprecated endpoint carries none of them
    const live = await admin('/api/applications').expect(200);
    expect(live.headers['sunset']).toBeUndefined();
    expect(live.headers['deprecation']).toBeUndefined();
  });

  it('output security headers: nosniff, X-Frame-Options DENY, CSP default-src none, no X-Powered-By', async () => {
    const res = await admin('/api/applications').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['content-type']).toContain('application/json'); // forced JSON content type
    expect(res.headers['x-powered-by']).toBeUndefined(); // no framework fingerprinting
  });

  it('OBS-1 metrics: GET /api/metrics exposes Prometheus text with default + HTTP series', async () => {
    await admin('/api/applications').expect(200); // generate at least one HTTP observation
    const res = await admin('/api/metrics').expect(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('http_request_duration_seconds'); // our HTTP histogram
    expect(res.text).toContain('http_requests_total'); // our HTTP counter
    expect(res.text).toMatch(/process_|nodejs_/); // prom-client default process/node metrics
  });

  it('error contracts: 400 on a bad body, 400 on a malformed id, 404 on an unknown id', async () => {
    await postAdmin('/api/applications', { name: 'x' }).expect(400); // missing tier + ref
    await admin('/api/applications/not-a-uuid').expect(400); // ParseUUIDPipe
    await admin('/api/applications/00000000-0000-0000-0000-000000000000').expect(404); // unknown
  });
});
