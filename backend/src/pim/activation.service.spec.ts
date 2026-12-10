import { describe, it, expect, vi } from 'vitest';
import { ConflictException, ForbiddenException, UnprocessableEntityException } from '@nestjs/common';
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
