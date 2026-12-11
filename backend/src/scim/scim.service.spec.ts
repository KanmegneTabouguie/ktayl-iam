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
  activeCount?: number;
  existingLink?: any;
  client?: Partial<ScimClient>;
  token?: string;
}) {
  const links = {
    findOne: vi.fn().mockResolvedValue(opts.existingLink ?? null),
    create: vi.fn((v: any) => ({ ...v })),
    save: vi.fn(async (v: any) => v),
  };
  const apps = {
    createQueryBuilder: vi.fn(() => ({
      innerJoin: () => ({ where: () => ({ getOne: async () => opts.app ?? null }) }),
    })),
  };
  const assignments = {
    createQueryBuilder: vi.fn(() => ({
      innerJoin: () => ({
        where: () => ({ andWhere: () => ({ andWhere: () => ({ getCount: async () => opts.activeCount ?? 1 }) }) }),
      }),
    })),
  };
  const client = {
    configured: vi.fn(() => Boolean(opts.token ?? 'tok')),
    findUserByUserName: vi.fn().mockResolvedValue(null),
    createUser: vi.fn().mockResolvedValue({ id: 'ext-1', userName: '900001', active: true }),
    setActive: vi.fn().mockResolvedValue(undefined),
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
  return { svc, links, client, audit };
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
