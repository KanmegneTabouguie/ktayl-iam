import { describe, it, expect, vi } from 'vitest';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ActivationService } from './activation.service.js';

const ROLE_ID = 'aaaaaaaa-1111-1111-1111-111111111111';
const ASG_ID = 'asg-1';
const USER = '900009';

function build(roleOverrides: Record<string, unknown> = {}, opts: { eligible?: boolean } = {}) {
  const eligible = opts.eligible ?? true;
  const role: any = {
    id: 'role-1',
    name: 'admin',
    privileged: true,
    activationMaxHours: 8,
    activationRequiresApproval: false,
    activationRequiresMfa: false,
    application: { name: 'Platform' },
    ...roleOverrides,
  };
  const assignment: any = eligible
    ? { id: ASG_ID, userId: USER, roleId: ROLE_ID, status: 'eligible', grantedBy: 'admin', syncedAt: null, role }
    : null;

  const activationsStore: any[] = [];
  const assignments = {
    findOne: vi.fn(async ({ where }: any) =>
      assignment && where.userId === assignment.userId && where.roleId === assignment.roleId && where.status === 'eligible'
        ? assignment
        : null,
    ),
    save: vi.fn(async (a: any) => a),
  };
  const activations = {
    // the only findOne is the open-window guard (assignmentId + status in [pending,active]).
    findOne: vi.fn(async ({ where }: any) =>
      activationsStore.find((x) => x.assignmentId === where.assignmentId && (x.status === 'pending' || x.status === 'active')) ?? null,
    ),
    create: (x: any) => ({ id: 'act-1', stepUpVerified: false, startedAt: null, expiresAt: null, ...x }),
    save: vi.fn(async (a: any) => {
      const row = { id: a.id ?? 'act-1', createdAt: new Date(), ...a };
      const i = activationsStore.findIndex((x) => x.id === row.id);
      if (i >= 0) activationsStore[i] = row;
      else activationsStore.push(row);
      return row;
    }),
    find: vi.fn(async () => activationsStore.map((a) => ({ ...a, assignment: { role: role } }))),
  };
  const sync = { provision: vi.fn(async () => {}), revoke: vi.fn(async () => {}) };
  const audit = { record: vi.fn(async () => {}) };
  const svc = new ActivationService(activations as any, assignments as any, sync as any, audit as any);
  return { svc, assignment, activationsStore, sync, audit };
}

describe('ActivationService — S032 JIT activation (IGA-07, ADR-018)', () => {
  it('activates a non-gated role → active window + provision + assignment active', async () => {
    const { svc, assignment, sync, audit } = build();
    const act = await svc.activate(USER, ROLE_ID, 'deploy a prod hotfix', 4);
    expect(act.status).toBe('active');
    expect(act.expiresAt).toBeInstanceOf(Date);
    expect(assignment.status).toBe('active'); // standing membership is now backed by the window
    expect(sync.provision).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'activation.activated' }));
  });

  it('403s a user who is not eligible', async () => {
    const { svc, sync } = build({}, { eligible: false });
    await expect(svc.activate(USER, ROLE_ID, 'reason', 2)).rejects.toBeInstanceOf(ForbiddenException);
    expect(sync.provision).not.toHaveBeenCalled();
  });

  it('422s a window longer than the role max (never trusts the client value)', async () => {
    const { svc } = build({ activationMaxHours: 8 });
    await expect(svc.activate(USER, ROLE_ID, 'reason', 9)).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('422s a non-positive window', async () => {
    const { svc } = build();
    await expect(svc.activate(USER, ROLE_ID, 'reason', 0)).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('422s an empty reason (reason is mandatory)', async () => {
    const { svc } = build();
    await expect(svc.activate(USER, ROLE_ID, '   ', 2)).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('a gated role (approval/MFA) stays PENDING and provisions nothing (fail-closed)', async () => {
    const { svc, assignment, sync, audit } = build({ activationRequiresApproval: true });
    const act = await svc.activate(USER, ROLE_ID, 'need elevated access', 2);
    expect(act.status).toBe('pending');
    expect(act.expiresAt).toBeNull();
    expect(assignment.status).toBe('eligible'); // not activated yet
    expect(sync.provision).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'activation.requested' }));
  });

  it('rejects a second open activation for the same eligibility', async () => {
    const { svc, activationsStore } = build();
    activationsStore.push({ id: 'existing', assignmentId: ASG_ID, status: 'active' });
    await expect(svc.activate(USER, ROLE_ID, 'reason', 2)).rejects.toBeInstanceOf(ConflictException);
  });

  it('listMine returns the caller activations with a remaining time for live windows', async () => {
    const { svc, activationsStore } = build();
    const future = new Date(Date.now() + 3600_000);
    activationsStore.push({ id: 'act-1', assignmentId: ASG_ID, activatedBy: USER, status: 'active', expiresAt: future, reason: 'x', requestedHours: 1 });
    const mine = await svc.listMine(USER);
    expect(mine).toHaveLength(1);
    expect(mine[0].status).toBe('active');
    expect(mine[0].remainingSeconds as number).toBeGreaterThan(0);
  });
});

// ── S034 — auto-expiry sweep + early deactivation ───────────────────────────────────────────────
function buildSweep() {
  const assignment: any = { id: ASG_ID, userId: USER, roleId: ROLE_ID, status: 'active', syncedAt: new Date(), role: { authentikGroupRef: 'g', name: 'admin', application: { name: 'Platform' } } };
  const store: any[] = [];
  const activations = {
    find: vi.fn(async ({ where }: any) => {
      const now = Date.now();
      return store.filter((a) => a.status === where.status && (where.expiresAt ? a.expiresAt && a.expiresAt.getTime() < now : true));
    }),
    findOne: vi.fn(async ({ where }: any) => store.find((a) => a.id === where.id) ?? null),
    save: vi.fn(async (a: any) => {
      const i = store.findIndex((x) => x.id === a.id);
      if (i >= 0) store[i] = a;
      else store.push(a);
      return a;
    }),
  };
  const assignments = { save: vi.fn(async (a: any) => a) };
  const sync = { provision: vi.fn(async () => {}), revoke: vi.fn(async () => {}) };
  const audit = { record: vi.fn(async () => {}) };
  const svc = new ActivationService(activations as any, assignments as any, sync as any, audit as any);
  return { svc, store, assignment, sync, audit };
}

describe('ActivationService — S034 auto-expiry + deactivation (IGA-07, ADR-018)', () => {
  it('sweepExpired closes an expired window → revoke + expired + assignment back to eligible', async () => {
    const { svc, store, assignment, sync, audit } = buildSweep();
    store.push({ id: 'act-1', assignmentId: ASG_ID, activatedBy: USER, status: 'active', expiresAt: new Date(Date.now() - 1000), assignment });
    await svc.sweepExpired();
    expect(sync.revoke).toHaveBeenCalledTimes(1);
    expect(store[0].status).toBe('expired');
    expect(assignment.status).toBe('eligible'); // eligibility persists, not revoked
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'activation.expired' }));
  });

  it('sweepExpired leaves a not-yet-expired window untouched', async () => {
    const { svc, store, sync } = buildSweep();
    store.push({ id: 'act-1', assignmentId: ASG_ID, status: 'active', expiresAt: new Date(Date.now() + 3600_000) });
    await svc.sweepExpired();
    expect(sync.revoke).not.toHaveBeenCalled();
    expect(store[0].status).toBe('active');
  });

  it('a failed revoke leaves the window active so the next sweep retries (no stuck window)', async () => {
    const { svc, store, assignment, sync } = buildSweep();
    sync.revoke.mockRejectedValueOnce(new Error('authentik down'));
    store.push({ id: 'act-1', assignmentId: ASG_ID, status: 'active', expiresAt: new Date(Date.now() - 1000), assignment });
    await svc.sweepExpired();
    expect(store[0].status).toBe('active'); // NOT marked expired
    expect(assignment.status).toBe('active'); // not flipped
  });

  it('deactivate ends the user own active window early', async () => {
    const { svc, store, assignment, sync } = buildSweep();
    store.push({ id: '11111111-2222-3333-4444-555555555555', assignmentId: ASG_ID, activatedBy: USER, status: 'active', assignment });
    const a = await svc.deactivate(USER, '11111111-2222-3333-4444-555555555555');
    expect(a.status).toBe('cancelled');
    expect(sync.revoke).toHaveBeenCalledTimes(1);
    expect(assignment.status).toBe('eligible');
  });

  it('deactivate 403s someone else activation', async () => {
    const { svc, store, assignment } = buildSweep();
    store.push({ id: '11111111-2222-3333-4444-555555555555', assignmentId: ASG_ID, activatedBy: USER, status: 'active', assignment });
    await expect(svc.deactivate('999999', '11111111-2222-3333-4444-555555555555')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('deactivate 409s a window that is not active', async () => {
    const { svc, store, assignment } = buildSweep();
    store.push({ id: '11111111-2222-3333-4444-555555555555', assignmentId: ASG_ID, activatedBy: USER, status: 'expired', assignment });
    await expect(svc.deactivate(USER, '11111111-2222-3333-4444-555555555555')).rejects.toBeInstanceOf(ConflictException);
  });

  it('deactivate 404s an unknown activation', async () => {
    const { svc } = buildSweep();
    await expect(svc.deactivate(USER, '00000000-0000-0000-0000-000000000000')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deactivate surfaces a revoke failure as 503 (window stays active)', async () => {
    const { svc, store, assignment, sync } = buildSweep();
    sync.revoke.mockRejectedValueOnce(new Error('authentik down'));
    store.push({ id: '11111111-2222-3333-4444-555555555555', assignmentId: ASG_ID, activatedBy: USER, status: 'active', assignment });
    await expect(svc.deactivate(USER, '11111111-2222-3333-4444-555555555555')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(store[0].status).toBe('active');
  });
});
