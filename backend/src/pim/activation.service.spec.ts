import { describe, it, expect, vi } from 'vitest';
import {
  BadRequestException,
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
const OWNER = '900003';
const BACKUP = '900001';
const ACT_ID = '11111111-2222-3333-4444-555555555555';

/** A fresh MFA step-up auth context (recent `auth_time` + an MFA `amr`) for S042 tests. */
function freshMfa() {
  return { authTime: Math.floor(Date.now() / 1000), amr: ['mfa'] };
}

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
  const config = { get: (k: string) => (k === 'pim' ? { maxActivationHours: 24, stepUpMaxAgeSeconds: 300, stepUpMethods: ['mfa', 'otp', 'webauthn'] } : { fallbackApprover: BACKUP }) };
  const svc = new ActivationService(activations as any, assignments as any, sync as any, audit as any, config as any);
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
  const config = { get: (k: string) => (k === 'pim' ? { maxActivationHours: 24, stepUpMaxAgeSeconds: 300, stepUpMethods: ['mfa', 'otp', 'webauthn'] } : { fallbackApprover: BACKUP }) };
  const svc = new ActivationService(activations as any, assignments as any, sync as any, audit as any, config as any);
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
    store.push({ id: ACT_ID, assignmentId: ASG_ID, activatedBy: USER, status: 'active', assignment });
    await expect(svc.deactivate(USER, ACT_ID)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(store[0].status).toBe('active');
  });
});

// ── S033 — activation approval + step-up MFA gate ───────────────────────────────────────────────
function buildApproval(roleOverrides: Record<string, unknown> = {}) {
  const role: any = {
    id: 'role-1',
    name: 'admin',
    owner: OWNER,
    privileged: true,
    activationMaxHours: 8,
    activationRequiresApproval: true,
    activationRequiresMfa: false,
    application: { name: 'Platform' },
    ...roleOverrides,
  };
  const assignment: any = { id: ASG_ID, userId: USER, roleId: ROLE_ID, status: 'eligible', role };
  const activation: any = { id: ACT_ID, assignmentId: ASG_ID, activatedBy: USER, reason: 'x', requestedHours: 2, status: 'pending', approvedBy: null, stepUpVerified: false, assignment };
  const store = [activation];
  const activations = {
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
  const config = { get: (k: string) => (k === 'pim' ? { maxActivationHours: 24, stepUpMaxAgeSeconds: 300, stepUpMethods: ['mfa', 'otp', 'webauthn'] } : { fallbackApprover: BACKUP }) };
  const svc = new ActivationService(activations as any, assignments as any, sync as any, audit as any, config as any);
  return { svc, role, activation, assignment, sync, audit };
}

describe('ActivationService — S033 approval + step-up (IGA-07, ADR-018)', () => {
  it('the role owner approving a pending activation opens the window + provisions', async () => {
    const { svc, activation, assignment, sync } = buildApproval();
    const a = await svc.approveActivation(OWNER, ACT_ID, true);
    expect(a.approvedBy).toBe(OWNER);
    expect(activation.status).toBe('active');
    expect(assignment.status).toBe('active');
    expect(sync.provision).toHaveBeenCalledTimes(1);
  });

  it('refuses self-approval (the activator cannot approve their own activation)', async () => {
    const { svc } = buildApproval();
    await expect(svc.approveActivation(USER, ACT_ID, true)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a non-designated approver', async () => {
    const { svc, sync } = buildApproval();
    await expect(svc.approveActivation('900077', ACT_ID, true)).rejects.toBeInstanceOf(ForbiddenException);
    expect(sync.provision).not.toHaveBeenCalled();
  });

  it('when the owner IS the activator, the backup approver is designated', async () => {
    const { svc, activation } = buildApproval({ owner: USER });
    await expect(svc.approveActivation(USER, ACT_ID, true)).rejects.toBeInstanceOf(ForbiddenException); // self
    const a = await svc.approveActivation(BACKUP, ACT_ID, true);
    expect(a.approvedBy).toBe(BACKUP);
    expect(activation.status).toBe('active');
  });

  it('a denial cancels the activation and provisions nothing', async () => {
    const { svc, activation, sync } = buildApproval();
    const a = await svc.approveActivation(OWNER, ACT_ID, false, 'too risky');
    expect(a.status).toBe('cancelled');
    expect(activation.status).toBe('cancelled');
    expect(sync.provision).not.toHaveBeenCalled();
  });

  it('400s approving a role that does not require approval', async () => {
    const { svc } = buildApproval({ activationRequiresApproval: false });
    await expect(svc.approveActivation(OWNER, ACT_ID, true)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('is fail-closed: approval alone does NOT open a role that also requires step-up MFA', async () => {
    const { svc, activation, sync } = buildApproval({ activationRequiresMfa: true });
    await svc.approveActivation(OWNER, ACT_ID, true);
    expect(activation.status).toBe('pending'); // still gated on MFA (SEC-P5)
    expect(sync.provision).not.toHaveBeenCalled();
    const a = await svc.verifyStepUp(USER, ACT_ID, freshMfa());
    expect(a.status).toBe('active');
    expect(sync.provision).toHaveBeenCalledTimes(1);
  });

  it('step-up by the activator opens an MFA-only gated activation (fresh MFA)', async () => {
    const { svc, activation, sync } = buildApproval({ activationRequiresApproval: false, activationRequiresMfa: true });
    const a = await svc.verifyStepUp(USER, ACT_ID, freshMfa());
    expect(a.stepUpVerified).toBe(true);
    expect(activation.status).toBe('active');
    expect(sync.provision).toHaveBeenCalledTimes(1);
  });

  it('S042 FAIL-CLOSED: a STALE auth is rejected as a step-up (SEC-C4, T19) — nothing provisioned', async () => {
    const { svc, activation, sync } = buildApproval({ activationRequiresApproval: false, activationRequiresMfa: true });
    const stale = { authTime: Math.floor(Date.now() / 1000) - 3600, amr: ['mfa'] }; // 1h old > 300s window
    await expect(svc.verifyStepUp(USER, ACT_ID, stale)).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(activation.stepUpVerified).not.toBe(true);
    expect(sync.provision).not.toHaveBeenCalled();
  });

  it('S042 FAIL-CLOSED: a fresh but NON-MFA auth (password only) is rejected', async () => {
    const { svc, sync } = buildApproval({ activationRequiresApproval: false, activationRequiresMfa: true });
    const pwdOnly = { authTime: Math.floor(Date.now() / 1000), amr: ['pwd'] };
    await expect(svc.verifyStepUp(USER, ACT_ID, pwdOnly)).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(sync.provision).not.toHaveBeenCalled();
  });

  it('refuses a step-up for someone else activation', async () => {
    const { svc } = buildApproval({ activationRequiresApproval: false, activationRequiresMfa: true });
    await expect(svc.verifyStepUp('900077', ACT_ID, freshMfa())).rejects.toBeInstanceOf(ForbiddenException);
  });
});

// ── S035 — JIT drift detection ──────────────────────────────────────────────────────────────────
function buildDrift(assignmentRows: any[], activationRows: any[]) {
  const assignments = {
    find: vi.fn(async ({ where }: any) => assignmentRows.filter((a) => a.status === where.status)),
    save: vi.fn(async (a: any) => a),
  };
  const activations = {
    findOne: vi.fn(async ({ where }: any) => activationRows.find((x) => x.assignmentId === where.assignmentId && x.status === where.status) ?? null),
  };
  const sync = { provision: vi.fn(async () => {}), revoke: vi.fn(async () => {}) };
  const audit = { record: vi.fn(async () => {}) };
  const config = { get: (k: string) => (k === 'pim' ? { maxActivationHours: 24, stepUpMaxAgeSeconds: 300, stepUpMethods: ['mfa', 'otp', 'webauthn'] } : { fallbackApprover: BACKUP }) };
  const svc = new ActivationService(activations as any, assignments as any, sync as any, audit as any, config as any);
  return { svc, sync, audit };
}

describe('ActivationService — S035 JIT drift detection (IGA-07, ADR-018)', () => {
  it('revokes a standing JIT membership that has no active activation + alerts', async () => {
    const asg = { id: 'a1', userId: USER, roleId: ROLE_ID, status: 'active', role: { privileged: true, authentikGroupRef: 'g' } };
    const { svc, sync, audit } = buildDrift([asg], []);
    const drift = await svc.detectJitDrift();
    expect(drift).toBe(1);
    expect(sync.revoke).toHaveBeenCalledTimes(1);
    expect(asg.status).toBe('eligible');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'activation.drift_revoked' }));
  });

  it('does NOT touch a JIT membership backed by an active activation (no false positive)', async () => {
    const asg = { id: 'a1', userId: USER, roleId: ROLE_ID, status: 'active', role: { privileged: true, authentikGroupRef: 'g' } };
    const { svc, sync } = buildDrift([asg], [{ assignmentId: 'a1', status: 'active' }]);
    const drift = await svc.detectJitDrift();
    expect(drift).toBe(0);
    expect(sync.revoke).not.toHaveBeenCalled();
    expect(asg.status).toBe('active');
  });

  it('ignores non-privileged active assignments (normal standing access)', async () => {
    const asg = { id: 'a1', userId: USER, roleId: ROLE_ID, status: 'active', role: { privileged: false, authentikGroupRef: 'g' } };
    const { svc, sync } = buildDrift([asg], []);
    const drift = await svc.detectJitDrift();
    expect(drift).toBe(0);
    expect(sync.revoke).not.toHaveBeenCalled();
  });

  it('a failed revoke is skipped (no crash) and retried next run', async () => {
    const asg = { id: 'a1', userId: USER, roleId: ROLE_ID, status: 'active', role: { privileged: true, authentikGroupRef: 'g' } };
    const { svc, sync } = buildDrift([asg], []);
    sync.revoke.mockRejectedValueOnce(new Error('authentik down'));
    const drift = await svc.detectJitDrift();
    expect(drift).toBe(0);
    expect(asg.status).toBe('active'); // left for retry
  });
});

describe('ActivationService — S037 listAll (admin PIM who-has-what)', () => {
  it('surfaces privileged holdings with state eligible vs active + remaining for live windows', async () => {
    const holdings = [
      { id: 'a1', userId: USER, roleId: ROLE_ID, status: 'active', role: { privileged: true, name: 'admin', application: { name: 'Platform' } } },
      { id: 'a2', userId: '900008', roleId: 'r2', status: 'eligible', role: { privileged: true, name: 'ops', application: { name: 'Vault' } } },
      { id: 'a3', userId: '900007', roleId: 'r3', status: 'active', role: { privileged: false, name: 'viewer', application: { name: 'Grafana' } } },
    ];
    const live = [{ assignmentId: 'a1', status: 'active', reason: 'hotfix', approvedBy: '900003', expiresAt: new Date(Date.now() + 3600_000) }];
    const assignments = { find: vi.fn(async () => holdings) };
    const activations = { find: vi.fn(async () => live) };
    const svc = new ActivationService(activations as any, assignments as any, {} as any, {} as any, { get: (k: string) => (k === 'pim' ? { maxActivationHours: 24, stepUpMaxAgeSeconds: 300, stepUpMethods: ['mfa', 'otp', 'webauthn'] } : { fallbackApprover: BACKUP }) } as any);
    const out = await svc.listAll();
    expect(out).toHaveLength(2); // the non-privileged holding is excluded
    const active = out.find((r) => r.user === USER)!;
    expect(active).toMatchObject({ state: 'active', role: 'Platform — admin', reason: 'hotfix', approvedBy: '900003' });
    expect(active.remainingSeconds as number).toBeGreaterThan(0);
    const elig = out.find((r) => r.user === '900008')!;
    expect(elig).toMatchObject({ state: 'eligible', remainingSeconds: null });
  });
});

describe('ActivationService — S036 listMyEligibility (self-service read)', () => {
  it('returns only the eligible PRIVILEGED roles with their policy', async () => {
    const rows = [
      { userId: USER, roleId: ROLE_ID, status: 'eligible', role: { privileged: true, activationMaxHours: 8, activationRequiresApproval: true, activationRequiresMfa: false, name: 'admin', application: { name: 'Platform' } } },
      { userId: USER, roleId: 'other', status: 'eligible', role: { privileged: false, name: 'viewer', application: { name: 'App' } } },
    ];
    const assignments = { find: vi.fn(async () => rows) };
    const svc = new ActivationService({} as any, assignments as any, {} as any, {} as any, { get: (k: string) => (k === 'pim' ? { maxActivationHours: 24, stepUpMaxAgeSeconds: 300, stepUpMethods: ['mfa', 'otp', 'webauthn'] } : { fallbackApprover: BACKUP }) } as any);
    const out = await svc.listMyEligibility(USER);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ role: 'Platform — admin', maxHours: 8, requiresApproval: true, requiresMfa: false });
  });
});
