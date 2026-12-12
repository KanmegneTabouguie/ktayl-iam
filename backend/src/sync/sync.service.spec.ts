import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SyncService } from './sync.service.js';
import type { Assignment } from '../catalog/entities/assignment.entity.js';

/**
 * S005 unit spec — the Authentik sync engine. Covers provision (AC-1/2), revoke (AC-3) and the
 * reconcile drift-healing (AC-4) with the Authentik client, ScimService and ConditionalAccessService
 * mocked. Verifies the fail-safe discipline (a dependency failure never throws out of the fan-out /
 * never undoes a grant) and the exclusive-group safety on removals.
 */
function build(opts: { configured?: boolean; exclusiveGroups?: string[] } = {}) {
  const assignments = { find: vi.fn(async () => [] as any[]), save: vi.fn(async (v: any) => v) };
  const roles = { findOneByOrFail: vi.fn(), find: vi.fn(async () => [] as any[]) };
  const ak = {
    configured: opts.configured ?? true,
    addUserToGroup: vi.fn(async () => undefined),
    removeUserFromGroup: vi.fn(async () => undefined),
    groupMemberUsernames: vi.fn(async () => [] as string[]),
  };
  const audit = { record: vi.fn(async () => undefined) };
  const config = { get: () => ({ exclusiveGroups: opts.exclusiveGroups ?? [] }) };
  const conditionalAccess = { ensureBoundById: vi.fn(async () => undefined) };
  const scim = {
    provisionForAssignment: vi.fn(async () => undefined),
    deprovisionForAssignment: vi.fn(async () => undefined),
  };
  const svc = new SyncService(
    assignments as any,
    roles as any,
    ak as any,
    audit as any,
    config as any,
    conditionalAccess as any,
    scim as any,
  );
  return { svc, assignments, roles, ak, audit, conditionalAccess, scim };
}

const ASSIGN = (over: Partial<Assignment> = {}): Assignment =>
  ({
    id: 'a1',
    userId: '100001',
    roleId: 'r1',
    status: 'active',
    role: { id: 'r1', authentikGroupRef: 'G_viewer', applicationId: 'app1' },
    ...over,
  }) as Assignment;

describe('SyncService.provision (AC-1/AC-2)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('adds the group, marks synced, audits, binds CA, and fans out SCIM (happy path)', async () => {
    const { svc, ak, assignments, audit, conditionalAccess, scim } = build({ configured: true });
    await svc.provision(ASSIGN());
    expect(ak.addUserToGroup).toHaveBeenCalledWith('100001', 'G_viewer');
    const saved = assignments.save.mock.calls.at(-1)![0];
    expect(saved.syncedAt).toBeInstanceOf(Date);
    expect(saved.lastSyncError).toBeNull();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'assignment.synced' }));
    expect(conditionalAccess.ensureBoundById).toHaveBeenCalledWith('app1');
    expect(scim.provisionForAssignment).toHaveBeenCalled();
  });

  it('loads the role via findOneByOrFail when not eagerly present', async () => {
    const { svc, roles, ak } = build({ configured: true });
    roles.findOneByOrFail.mockResolvedValue({ authentikGroupRef: 'G_fetched', applicationId: 'appX' });
    await svc.provision(ASSIGN({ role: undefined as any }));
    expect(roles.findOneByOrFail).toHaveBeenCalledWith({ id: 'r1' });
    expect(ak.addUserToGroup).toHaveBeenCalledWith('100001', 'G_fetched');
  });

  it('when Authentik is not configured: marks pending + still fans out SCIM, no group write', async () => {
    const { svc, ak, assignments, scim } = build({ configured: false });
    await svc.provision(ASSIGN());
    expect(ak.addUserToGroup).not.toHaveBeenCalled();
    const saved = assignments.save.mock.calls.at(-1)![0];
    expect(saved.syncedAt).toBeNull();
    expect(saved.lastSyncError).toContain('not configured');
    expect(scim.provisionForAssignment).toHaveBeenCalled();
  });

  it('a Conditional-Access bind failure is non-fatal (grant kept, SCIM still runs)', async () => {
    const { svc, conditionalAccess, scim } = build({ configured: true });
    conditionalAccess.ensureBoundById.mockRejectedValue(new Error('CA down'));
    await expect(svc.provision(ASSIGN())).resolves.toBeUndefined();
    expect(scim.provisionForAssignment).toHaveBeenCalled();
  });

  it('a SCIM fan-out failure is non-fatal (never throws out of provision)', async () => {
    const { svc, scim } = build({ configured: true });
    scim.provisionForAssignment.mockRejectedValue(new Error('SCIM down'));
    await expect(svc.provision(ASSIGN())).resolves.toBeUndefined();
  });

  it('an Authentik group-write failure marks pending, audits sync_failed, and rethrows', async () => {
    const { svc, ak, assignments, audit } = build({ configured: true });
    ak.addUserToGroup.mockRejectedValue(new Error('403'));
    await expect(svc.provision(ASSIGN())).rejects.toThrow('403');
    const saved = assignments.save.mock.calls.at(-1)![0];
    expect(saved.lastSyncError).toContain('403');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'assignment.sync_failed' }));
  });
});

describe('SyncService.revoke (AC-3)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('removes the group, audits, and fans out SCIM deprovision (configured)', async () => {
    const { svc, ak, audit, scim } = build({ configured: true });
    await svc.revoke(ASSIGN());
    expect(ak.removeUserFromGroup).toHaveBeenCalledWith('100001', 'G_viewer');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'assignment.unsynced' }));
    expect(scim.deprovisionForAssignment).toHaveBeenCalled();
  });

  it('still deprovisions SCIM when Authentik is not configured (independent plane)', async () => {
    const { svc, ak, scim } = build({ configured: false });
    await svc.revoke(ASSIGN());
    expect(ak.removeUserFromGroup).not.toHaveBeenCalled();
    expect(scim.deprovisionForAssignment).toHaveBeenCalled();
  });

  it('a SCIM deprovision failure is non-fatal', async () => {
    const { svc, scim } = build({ configured: true });
    scim.deprovisionForAssignment.mockRejectedValue(new Error('SCIM down'));
    await expect(svc.revoke(ASSIGN())).resolves.toBeUndefined();
  });
});

describe('SyncService.reconcile (AC-4)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('is a no-op when Authentik is not configured', async () => {
    const { svc } = build({ configured: false });
    const r = await svc.reconcile();
    expect(r.ran).toBe(false);
    expect(r.skippedReason).toMatch(/not configured/);
    expect(r.driftCount).toBe(0);
  });

  it('heals missing members (add), removes extraneous on EXCLUSIVE groups, alerts-only on others', async () => {
    const { svc, assignments, roles, ak, audit } = build({ configured: true, exclusiveGroups: ['G_excl'] });
    assignments.find.mockResolvedValue([ASSIGN()]); // user 100001 should be in G_viewer
    roles.find.mockResolvedValue([
      { authentikGroupRef: 'G_viewer' },
      { authentikGroupRef: 'G_excl' },
      { authentikGroupRef: 'G_other' },
    ]);
    const members: Record<string, string[]> = {
      G_viewer: [], // missing 100001 -> add
      G_excl: ['intruder'], // extraneous on exclusive -> remove (acts)
      G_other: ['intruder2'], // extraneous on non-exclusive -> alert only
    };
    ak.groupMemberUsernames.mockImplementation(async (g: string) => members[g] ?? []);

    const r = await svc.reconcile();

    expect(r.driftCount).toBe(3);
    expect(r.applied).toBe(2); // add + exclusive remove applied; the non-exclusive remove is alert-only
    expect(ak.addUserToGroup).toHaveBeenCalledWith('100001', 'G_viewer');
    expect(ak.removeUserFromGroup).toHaveBeenCalledWith('intruder', 'G_excl');
    expect(ak.removeUserFromGroup).not.toHaveBeenCalledWith('intruder2', 'G_other');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sync.drift_healed' }));
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sync.drift_detected' }));
    expect(svc.lastReport()).toMatchObject({ ran: true, driftCount: 3, applied: 2 });
  });

  it('a failed add is recorded ok:false and not counted as applied', async () => {
    const { svc, assignments, roles, ak } = build({ configured: true });
    assignments.find.mockResolvedValue([ASSIGN()]);
    roles.find.mockResolvedValue([{ authentikGroupRef: 'G_viewer' }]);
    ak.groupMemberUsernames.mockResolvedValue([]); // missing -> add
    ak.addUserToGroup.mockRejectedValue(new Error('boom'));

    const r = await svc.reconcile();
    expect(r.driftCount).toBe(1);
    expect(r.applied).toBe(0);
    expect(r.changes[0]).toMatchObject({ op: 'add', ok: false });
  });

  it('scheduledReconcile runs the reconcile without throwing', async () => {
    const { svc, assignments, roles, ak } = build({ configured: true });
    assignments.find.mockResolvedValue([ASSIGN()]);
    roles.find.mockResolvedValue([{ authentikGroupRef: 'G_viewer' }]);
    ak.groupMemberUsernames.mockResolvedValue([]); // one drift -> hits the warn branch
    await expect(svc.scheduledReconcile()).resolves.toBeUndefined();
  });

  it('lastReport is null before any reconcile', () => {
    const { svc } = build({ configured: true });
    expect(svc.lastReport()).toBeNull();
  });
});
