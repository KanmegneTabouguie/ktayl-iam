import { describe, it, expect, vi } from 'vitest';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { RecertificationService } from './recertification.service.js';

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const BACKUP = '900001';

function build(
  assignmentsList: any[] = [],
  recertOverrides: Record<string, any> = {},
  assignmentOverrides: Record<string, any> = {},
) {
  const recerts = {
    exists: vi.fn(async () => false),
    create: (x: any) => x,
    save: vi.fn(async (x: any) => ({ id: 'rc-1', ...x })),
    find: vi.fn(async () => []),
    findOne: vi.fn(async () => null),
    ...recertOverrides,
  };
  const assignments = {
    find: vi.fn(async () => assignmentsList),
    findOne: vi.fn(async () => null),
    save: vi.fn(async (x: any) => x),
    ...assignmentOverrides,
  };
  const audit = { record: vi.fn(async () => {}) };
  const sync = { revoke: vi.fn(async () => {}) };
  const config = {
    get: vi.fn((k: string) => (k === 'recert' ? { intervalDays: 365, graceDays: 30 } : { fallbackApprover: BACKUP })),
  };
  const svc = new RecertificationService(recerts as any, assignments as any, audit as any, sync as any, config as any);
  return { svc, recerts, assignments, audit, sync };
}

const DUE = { id: 'a1', userId: '900009', grantedAt: daysAgo(400), lastCertifiedAt: null, role: { owner: 'owner-1' } };

describe('RecertificationService — S051 openDue (automatic annual scheduler)', () => {
  it('opens a review item for a due assignment, routed to the role owner, and audits', async () => {
    const { svc, recerts, audit } = build([DUE]);
    const opened = await svc.openDue();
    expect(opened).toBe(1);
    expect(recerts.save).toHaveBeenCalledWith(expect.objectContaining({ assignmentId: 'a1', reviewer: 'owner-1', status: 'pending' }));
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'recertification.opened' }));
  });

  it('skips a not-yet-due assignment (recently granted)', async () => {
    const { svc, recerts } = build([{ ...DUE, grantedAt: daysAgo(10) }]);
    expect(await svc.openDue()).toBe(0);
    expect(recerts.save).not.toHaveBeenCalled();
  });

  it('uses last_certified_at over granted_at for the clock (recently certified = not due)', async () => {
    const { svc } = build([{ ...DUE, grantedAt: daysAgo(400), lastCertifiedAt: daysAgo(30) }]);
    expect(await svc.openDue()).toBe(0);
  });

  it('is idempotent: skips an assignment that already has a pending item', async () => {
    const { svc, recerts } = build([DUE], { exists: vi.fn(async () => true) });
    expect(await svc.openDue()).toBe(0);
    expect(recerts.save).not.toHaveBeenCalled();
  });

  it('falls back to the fallback approver when the role has no owner', async () => {
    const { svc, recerts } = build([{ ...DUE, role: { owner: null } }]);
    await svc.openDue();
    expect(recerts.save).toHaveBeenCalledWith(expect.objectContaining({ reviewer: BACKUP }));
  });
});

describe('RecertificationService — S052 reviewer decision (certify / revoke, no self-review)', () => {
  const ITEM = { id: 'rc-1', assignmentId: 'a1', reviewer: 'owner-1', status: 'pending' };
  const ASG = { id: 'a1', userId: '900009', roleId: 'r1', status: 'active', lastCertifiedAt: null };
  const withItem = (item: any, asg: any) =>
    build([], { findOne: vi.fn(async () => item) }, { findOne: vi.fn(async () => asg) });

  it('certify resets the clock + audits', async () => {
    const asg = { ...ASG };
    const { svc, audit } = withItem({ ...ITEM }, asg);
    const r = await svc.certify('rc-1', 'owner-1');
    expect(r.status).toBe('certified');
    expect(asg.lastCertifiedAt).toBeInstanceOf(Date);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'recertification.certified' }));
  });

  it('revoke removes the access (status revoked + sync.revoke) + audits', async () => {
    const asg = { ...ASG };
    const { svc, sync, audit } = withItem({ ...ITEM }, asg);
    const r = await svc.revoke('rc-1', 'owner-1');
    expect(r.status).toBe('revoked');
    expect(asg.status).toBe('revoked');
    expect(sync.revoke).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'recertification.revoked' }));
  });

  it('refuses a decision from someone who is NOT the assigned reviewer (403)', async () => {
    const { svc } = withItem({ ...ITEM }, { ...ASG });
    await expect(svc.certify('rc-1', 'someone-else')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses SELF-review: the holder cannot review their own access (403, SEC-RC2)', async () => {
    // reviewer == holder (role owner is the holder)
    const { svc } = withItem({ ...ITEM, reviewer: '900009' }, { ...ASG, userId: '900009' });
    await expect(svc.certify('rc-1', '900009')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses deciding an already-decided item (409)', async () => {
    const { svc } = withItem({ ...ITEM, status: 'certified' }, { ...ASG });
    await expect(svc.certify('rc-1', 'owner-1')).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('RecertificationService — S053 auto-revoke on non-response (fail-safe)', () => {
  it('auto-revokes the access behind an overdue pending item + audits', async () => {
    const item = { id: 'rc-1', assignmentId: 'a1', reviewer: 'owner-1', status: 'pending' };
    const asg = { id: 'a1', userId: '900009', roleId: 'r1', status: 'active' };
    const { svc, sync, audit } = build(
      [],
      { find: vi.fn(async () => [item]) },
      { findOne: vi.fn(async () => asg) },
    );
    const n = await svc.autoRevokeOverdue();
    expect(n).toBe(1);
    expect(item.status).toBe('auto_revoked');
    expect(asg.status).toBe('revoked');
    expect(sync.revoke).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'recertification.auto_revoked' }));
  });

  it('returns 0 when no pending item is overdue', async () => {
    const { svc, sync } = build([], { find: vi.fn(async () => []) });
    expect(await svc.autoRevokeOverdue()).toBe(0);
    expect(sync.revoke).not.toHaveBeenCalled();
  });

  it('still closes the item if the assignment is already gone (no crash)', async () => {
    const item = { id: 'rc-1', assignmentId: 'a1', reviewer: 'owner-1', status: 'pending' };
    const { svc } = build([], { find: vi.fn(async () => [item]) }, { findOne: vi.fn(async () => null) });
    expect(await svc.autoRevokeOverdue()).toBe(1);
    expect(item.status).toBe('auto_revoked');
  });
});
