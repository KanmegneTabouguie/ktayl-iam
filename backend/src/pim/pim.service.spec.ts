import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PimService } from './pim.service.js';

const ROLE_ID = '11111111-1111-1111-1111-111111111111';

function build(roleOverrides: Record<string, unknown> = {}, maxActivationHours = 24) {
  const role: any = {
    id: ROLE_ID,
    name: 'admin',
    owner: '900003',
    privileged: false,
    activationMaxHours: null,
    activationRequiresApproval: false,
    activationRequiresMfa: false,
    application: { name: 'Platform' },
    ...roleOverrides,
  };
  const assignmentsStore: any[] = [];
  const roles = {
    findOne: vi.fn(async ({ where }: any) => (where.id === role.id ? role : null)),
    save: vi.fn(async (r: any) => {
      Object.assign(role, r);
      return role;
    }),
  };
  const assignments = {
    findOne: vi.fn(async ({ where }: any) =>
      assignmentsStore.find((a) => a.userId === where.userId && a.roleId === where.roleId) ?? null,
    ),
    create: (x: any) => ({ id: 'asg-1', ...x }),
    save: vi.fn(async (a: any) => {
      const i = assignmentsStore.findIndex((x) => x.id === a.id);
      if (i >= 0) assignmentsStore[i] = a;
      else assignmentsStore.push(a);
      return a;
    }),
  };
  const audit = { record: vi.fn(async () => {}) };
  const config = { get: vi.fn(() => ({ maxActivationHours })) };
  const svc = new PimService(roles as any, assignments as any, audit as any, config as any);
  return { svc, role, assignmentsStore, audit };
}

describe('PimService — S031 privileged role + eligibility (IGA-07, ADR-018)', () => {
  it('marks a role privileged with its activation policy + audits', async () => {
    const { svc, audit } = build();
    const r = await svc.markRolePrivileged(ROLE_ID, { maxHours: 8, requiresApproval: true, requiresMfa: false }, '900001');
    expect(r.privileged).toBe(true);
    expect(r.activationMaxHours).toBe(8);
    expect(r.activationRequiresApproval).toBe(true);
    expect(r.activationRequiresMfa).toBe(false);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'role.marked_privileged' }));
  });

  it('rejects an out-of-range activation window (0 and > max)', async () => {
    const { svc } = build();
    await expect(svc.markRolePrivileged(ROLE_ID, { maxHours: 0, requiresApproval: false, requiresMfa: false }, 'a')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.markRolePrivileged(ROLE_ID, { maxHours: 25, requiresApproval: false, requiresMfa: false }, 'a')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('enforces a stricter org operational cap from config (PIM_MAX_ACTIVATION_HOURS)', async () => {
    const { svc } = build({}, 4); // org policy caps windows at 4h, below the 24h structural ceiling
    await expect(svc.markRolePrivileged(ROLE_ID, { maxHours: 8, requiresApproval: false, requiresMfa: false }, 'a')).rejects.toBeInstanceOf(BadRequestException);
    const r = await svc.markRolePrivileged(ROLE_ID, { maxHours: 4, requiresApproval: false, requiresMfa: false }, 'a');
    expect(r.activationMaxHours).toBe(4);
  });

  it('404s an unknown role', async () => {
    const { svc } = build();
    await expect(svc.markRolePrivileged('00000000-0000-0000-0000-000000000000', { maxHours: 4, requiresApproval: false, requiresMfa: false }, 'a')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('grants eligibility on a privileged role → an `eligible` assignment with NO membership', async () => {
    const { svc, assignmentsStore } = build({ privileged: true, activationMaxHours: 8 });
    const a = await svc.grantEligibility('900009', ROLE_ID, '900001');
    expect(a.status).toBe('eligible');
    expect(a.grantedBy).toBe('900001');
    expect(a.syncedAt).toBeNull(); // eligible is never synced/provisioned
    expect(assignmentsStore).toHaveLength(1);
  });

  it('rejects eligibility on a non-privileged role (those use request -> dual approval)', async () => {
    const { svc } = build({ privileged: false });
    await expect(svc.grantEligibility('900009', ROLE_ID, 'a')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a duplicate active/eligible assignment', async () => {
    const { svc, assignmentsStore } = build({ privileged: true });
    assignmentsStore.push({ id: 'asg-1', userId: '900009', roleId: ROLE_ID, status: 'active' });
    await expect(svc.grantEligibility('900009', ROLE_ID, 'a')).rejects.toBeInstanceOf(ConflictException);
  });

  it('reuses a revoked row as eligible (idempotent re-grant, no duplicate)', async () => {
    const { svc, assignmentsStore } = build({ privileged: true });
    assignmentsStore.push({ id: 'asg-1', userId: '900009', roleId: ROLE_ID, status: 'revoked', revokedBy: 'x', revokedAt: new Date() });
    const a = await svc.grantEligibility('900009', ROLE_ID, '900001');
    expect(a.status).toBe('eligible');
    expect(a.revokedBy).toBeNull();
    expect(assignmentsStore).toHaveLength(1);
  });
});
