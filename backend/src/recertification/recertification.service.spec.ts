import { describe, it, expect, vi } from 'vitest';
import { RecertificationService } from './recertification.service.js';

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const BACKUP = '900001';

function build(assignmentsList: any[] = [], recertOverrides: Record<string, any> = {}) {
  const recerts = {
    exists: vi.fn(async () => false),
    create: (x: any) => x,
    save: vi.fn(async (x: any) => ({ id: 'rc-1', ...x })),
    find: vi.fn(async () => []),
    ...recertOverrides,
  };
  const assignments = { find: vi.fn(async () => assignmentsList) };
  const audit = { record: vi.fn(async () => {}) };
  const config = {
    get: vi.fn((k: string) => (k === 'recert' ? { intervalDays: 365, graceDays: 30 } : { fallbackApprover: BACKUP })),
  };
  const svc = new RecertificationService(recerts as any, assignments as any, audit as any, config as any);
  return { svc, recerts, assignments, audit };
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
