import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScimService } from './scim.service.js';
import type { ScimClient } from './scim.client.js';
import type { Application } from '../catalog/entities/application.entity.js';
import type { Assignment } from '../catalog/entities/assignment.entity.js';

/**
 * IGA-04 / S057 — joiner fan-out. A SCIM-enabled, configured app provisions the user on first active access;
 * a non-SCIM app is skipped; a push failure is fail-safe (link flagged `error`, never throws). Repos/client
 * are mocked — this is pure fan-out logic.
 */

const SCIM_APP: Partial<Application> = {
  id: 'app-1',
  name: 'Claims',
  authentikAppRef: 'claims',
  scimEnabled: true,
  scimBaseUrl: 'https://claims/scim/v2',
};
const ASSIGNMENT = { id: 'as-1', userId: '900001', roleId: 'role-1', status: 'active' } as Assignment;

function build(opts: {
  app?: Partial<Application> | null;
  apps?: Partial<Application>[];
  activeCount?: number;
  remaining?: number;
  existingLink?: any;
  links?: any[];
  expected?: string[];
  remote?: { id: string; userName: string; active: boolean }[];
  client?: Partial<ScimClient>;
  token?: string;
}) {
  const links = {
    findOne: vi.fn().mockResolvedValue(opts.existingLink ?? null),
    find: vi.fn().mockResolvedValue(opts.links ?? []),
    create: vi.fn((v: any) => ({ ...v })),
    save: vi.fn(async (v: any) => v),
  };
  const apps = {
    find: vi.fn().mockResolvedValue(opts.apps ?? (opts.app ? [opts.app] : [])),
    findOneByOrFail: vi.fn(async () => ({ ...(opts.app ?? {}) })),
    save: vi.fn(async (v: any) => v),
    createQueryBuilder: vi.fn(() => ({
      innerJoin: () => ({ where: () => ({ getOne: async () => opts.app ?? null }) }),
    })),
  };
  // A self-returning chain so any number of where/andWhere calls resolve to getCount/getRawMany.
  const count = opts.activeCount ?? opts.remaining ?? 1;
  const chain: any = {
    innerJoin: () => chain,
    where: () => chain,
    andWhere: () => chain,
    select: () => chain,
    getCount: async () => count,
    getRawMany: async () => (opts.expected ?? []).map((u) => ({ userId: u })),
  };
  const assignments = { createQueryBuilder: vi.fn(() => chain) };
  const client = {
    configured: vi.fn(() => Boolean(opts.token ?? 'tok')),
    findUserByUserName: vi.fn().mockResolvedValue(null),
    createUser: vi.fn().mockResolvedValue({ id: 'ext-1', userName: '900001', active: true }),
    setActive: vi.fn().mockResolvedValue(undefined),
    listActiveUsers: vi.fn().mockResolvedValue(opts.remote ?? []),
    ...(opts.client ?? {}),
  };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const config = { get: () => ({ defaultToken: opts.token ?? 'tok', tokensByKey: {} }) };
  const svc = new ScimService(
    links as any,
    apps as any,
    assignments as any,
    client as any,
    audit as any,
    config as any,
  );
  return { svc, links, client, audit, apps };
}

describe('ScimService.provisionForAssignment (S057 joiner fan-out)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates the remote user on first active access + records the external id + audits', async () => {
    const { svc, links, client, audit } = build({ app: SCIM_APP, activeCount: 1 });
    await svc.provisionForAssignment(ASSIGNMENT);
    expect(client.createUser).toHaveBeenCalledWith(expect.anything(), { userName: '900001' });
    const saved = links.save.mock.calls.at(-1)![0];
    expect(saved).toMatchObject({ status: 'active', externalId: 'ext-1', applicationId: 'app-1', userId: '900001' });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'scim.provisioned' }));
  });

  it('reactivates an existing deactivated remote user instead of creating a duplicate (idempotent)', async () => {
    const { svc, client } = build({
      app: SCIM_APP,
      activeCount: 1,
      client: { findUserByUserName: vi.fn().mockResolvedValue({ id: 'ext-7', userName: '900001', active: false }) },
    });
    await svc.provisionForAssignment(ASSIGNMENT);
    expect(client.createUser).not.toHaveBeenCalled();
    expect(client.setActive).toHaveBeenCalledWith(expect.anything(), 'ext-7', true);
  });

  it('is a no-op fast-path when the link is already active with an external id', async () => {
    const { svc, client } = build({
      app: SCIM_APP,
      activeCount: 1,
      existingLink: { applicationId: 'app-1', userId: '900001', status: 'active', externalId: 'ext-1' },
    });
    await svc.provisionForAssignment(ASSIGNMENT);
    expect(client.findUserByUserName).not.toHaveBeenCalled();
    expect(client.createUser).not.toHaveBeenCalled();
  });

  it('skips a non-SCIM app entirely (Authentik-only, no regression)', async () => {
    const { svc, client } = build({ app: { ...SCIM_APP, scimEnabled: false } });
    await svc.provisionForAssignment(ASSIGNMENT);
    expect(client.configured).not.toHaveBeenCalled();
    expect(client.createUser).not.toHaveBeenCalled();
  });

  it('skips when SCIM-enabled but no token configured (T33) — no link, no call', async () => {
    const { svc, client, links } = build({ app: SCIM_APP, token: '' });
    await svc.provisionForAssignment(ASSIGNMENT);
    expect(client.createUser).not.toHaveBeenCalled();
    expect(links.save).not.toHaveBeenCalled();
  });

  it('is fail-safe: a push failure flags the link error + audits, and never throws (SEC-SC2)', async () => {
    const { svc, links, audit } = build({
      app: SCIM_APP,
      activeCount: 1,
      client: { createUser: vi.fn().mockRejectedValue(new Error('SCIM POST /Users → 500')) },
    });
    await expect(svc.provisionForAssignment(ASSIGNMENT)).resolves.toBeUndefined();
    const saved = links.save.mock.calls.at(-1)![0];
    expect(saved.status).toBe('error');
    expect(saved.lastError).toContain('500');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'scim.provision_failed' }));
  });
});

describe('ScimService.deprovisionForAssignment (S058 leaver fan-out)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('deactivates the remote account when this revoke removes the LAST active access', async () => {
    const { svc, links, client, audit } = build({
      app: SCIM_APP,
      remaining: 0,
      existingLink: { applicationId: 'app-1', userId: '900001', status: 'active', externalId: 'ext-1' },
    });
    await svc.deprovisionForAssignment(ASSIGNMENT);
    expect(client.setActive).toHaveBeenCalledWith(expect.anything(), 'ext-1', false);
    expect(links.save.mock.calls.at(-1)![0].status).toBe('deprovisioned');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'scim.deprovisioned' }));
  });

  it('does NOT deprovision when the user keeps other active access to the app (SEC-SC1)', async () => {
    const { svc, client, links } = build({
      app: SCIM_APP,
      remaining: 1,
      existingLink: { applicationId: 'app-1', userId: '900001', status: 'active', externalId: 'ext-1' },
    });
    await svc.deprovisionForAssignment(ASSIGNMENT);
    expect(client.setActive).not.toHaveBeenCalled();
    expect(links.save).not.toHaveBeenCalled();
  });

  it('is idempotent: an already-deprovisioned link is a no-op', async () => {
    const { svc, client, links } = build({
      app: SCIM_APP,
      remaining: 0,
      existingLink: { applicationId: 'app-1', userId: '900001', status: 'deprovisioned', externalId: 'ext-1' },
    });
    await svc.deprovisionForAssignment(ASSIGNMENT);
    expect(client.setActive).not.toHaveBeenCalled();
    expect(links.save).not.toHaveBeenCalled();
  });

  it('is fail-safe: a deactivate failure flags the link error + never throws', async () => {
    const { svc, links, audit } = build({
      app: SCIM_APP,
      remaining: 0,
      existingLink: { applicationId: 'app-1', userId: '900001', status: 'active', externalId: 'ext-1' },
      client: { setActive: vi.fn().mockRejectedValue(new Error('SCIM PATCH /Users/ext-1 → 503')) },
    });
    await expect(svc.deprovisionForAssignment(ASSIGNMENT)).resolves.toBeUndefined();
    const saved = links.save.mock.calls.at(-1)![0];
    expect(saved.status).toBe('error');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'scim.deprovision_failed' }));
  });
});

describe('ScimService.reconcileScim (S059 drift heal)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates an expected user missing from the remote', async () => {
    const { svc, client } = build({ app: SCIM_APP, expected: ['900001'], remote: [], links: [] });
    const [r] = await svc.reconcileScim();
    expect(client.createUser).toHaveBeenCalled();
    expect(r).toMatchObject({ app: 'Claims', created: 1, deactivated: 0 });
  });

  it('deactivates a GOVERNED remote user no longer entitled', async () => {
    const link = { applicationId: 'app-1', userId: '900009', status: 'active', externalId: 'ext-9' };
    const { svc, client, audit } = build({
      app: SCIM_APP,
      expected: [],
      remote: [{ id: 'ext-9', userName: '900009', active: true }],
      links: [link],
    });
    const [r] = await svc.reconcileScim();
    expect(client.setActive).toHaveBeenCalledWith(expect.anything(), 'ext-9', false);
    expect(r.deactivated).toBe(1);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'scim.deprovisioned', detail: expect.objectContaining({ via: 'reconcile' }) }),
    );
  });

  it('alerts on an UNGOVERNED remote account (no link) without deactivating it (T34)', async () => {
    const { svc, client } = build({
      app: SCIM_APP,
      expected: [],
      remote: [{ id: 'x', userName: 'local-admin', active: true }],
      links: [],
    });
    const [r] = await svc.reconcileScim();
    expect(client.setActive).not.toHaveBeenCalled();
    expect(r.ungoverned).toEqual(['local-admin']);
  });

  it('skips an unconfigured SCIM app (no remote calls)', async () => {
    const { svc, client } = build({ app: SCIM_APP, token: '' });
    expect(await svc.reconcileScim()).toEqual([]);
    expect(client.listActiveUsers).not.toHaveBeenCalled();
  });
});

describe('ScimService admin surface (S060)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('listApps maps the configured flag (token wired?)', async () => {
    const { svc } = build({ apps: [SCIM_APP], token: 'tok' });
    const [a] = await svc.listApps();
    expect(a).toMatchObject({ id: 'app-1', name: 'Claims', scimEnabled: true, configured: true });
  });

  it('setConnector saves + audits; a blank base URL is stored as null', async () => {
    const { svc, apps, audit } = build({ app: SCIM_APP });
    await svc.setConnector('app-1', { enabled: true, baseUrl: '   ' }, 'admin1');
    const saved = apps.save.mock.calls.at(-1)![0];
    expect(saved.scimEnabled).toBe(true);
    expect(saved.scimBaseUrl).toBeNull();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'scim.connector_updated', actor: 'admin1' }));
  });
});
