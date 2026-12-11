import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SodService } from './sod.service.js';

function build(
  ruleOverrides: Record<string, any> = {},
  roleCount = 2,
  heldRoleIds: string[] = [],
  exceptionOverrides: Record<string, any> = {},
) {
  const rules = {
    exists: vi.fn(async () => false),
    create: (x: any) => x,
    save: vi.fn(async (x: any) => ({ id: 'sod-1', ...x })),
    find: vi.fn(async () => []),
    findOne: vi.fn(async () => null),
    ...ruleOverrides,
  };
  const roles = { find: vi.fn(async () => Array.from({ length: roleCount }, (_, i) => ({ id: `role-${i}` }))) };
  const assignments = {
    find: vi.fn(async () => heldRoleIds.map((id) => ({ roleId: id, status: 'active' }))),
  };
  const exceptions = {
    exists: vi.fn(async () => false),
    create: (x: any) => x,
    save: vi.fn(async (x: any) => ({ id: 'exc-1', ...x })),
    find: vi.fn(async () => []),
    findOne: vi.fn(async () => null),
    ...exceptionOverrides,
  };
  const config = { get: () => ({ exceptionWindowDays: 90 }) };
  const audit = { record: vi.fn(async () => {}) };
  const svc = new SodService(rules as any, roles as any, assignments as any, exceptions as any, audit as any, config as any);
  return { svc, rules, roles, assignments, exceptions, audit };
}

const ROLE_A = '11111111-1111-1111-1111-111111111111';
const ROLE_B = '22222222-2222-2222-2222-222222222222';

describe('SodService — S044 rule catalog (IGA-05, ADR-021)', () => {
  it('creates a rule, NORMALISES the pair (A⊗B == B⊗A), and audits', async () => {
    const { svc, rules, audit } = build();
    // pass the pair in REVERSE order → must be stored normalised (a <= b)
    const r = await svc.create({ roleAId: ROLE_B, roleBId: ROLE_A, severity: 'high', rationale: 'toxic' }, 'admin');
    expect(rules.save).toHaveBeenCalledWith(expect.objectContaining({ roleAId: ROLE_A, roleBId: ROLE_B, active: true }));
    expect(r.roleAId).toBe(ROLE_A);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sod_rule.created' }));
  });

  it('rejects a self-pair (400)', async () => {
    const { svc, roles } = build();
    await expect(
      svc.create({ roleAId: ROLE_A, roleBId: ROLE_A, severity: 'low', rationale: 'x' }, 'admin'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(roles.find).not.toHaveBeenCalled();
  });

  it('rejects an unknown role (404)', async () => {
    const { svc } = build({}, 1); // only one of the two roles exists
    await expect(
      svc.create({ roleAId: ROLE_A, roleBId: ROLE_B, severity: 'low', rationale: 'x' }, 'admin'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a duplicate pair in EITHER order (409)', async () => {
    const { svc, rules } = build({ exists: vi.fn(async () => true) });
    await expect(
      svc.create({ roleAId: ROLE_B, roleBId: ROLE_A, severity: 'low', rationale: 'x' }, 'admin'),
    ).rejects.toBeInstanceOf(ConflictException);
    // the duplicate check used the NORMALISED pair
    expect(rules.exists).toHaveBeenCalledWith({ where: { roleAId: ROLE_A, roleBId: ROLE_B } });
  });
});

describe('SodService — S044 retire / reactivate (never hard-delete)', () => {
  it('retires a rule (active=false) + audits sod_rule.retired', async () => {
    const rule = { id: 'sod-1', roleAId: ROLE_A, roleBId: ROLE_B, active: true };
    const { svc, audit } = build({ findOne: vi.fn(async () => rule) });
    const r = await svc.setActive('sod-1', false, 'admin');
    expect(r.active).toBe(false);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sod_rule.retired' }));
  });

  it('reactivates a retired rule + audits sod_rule.reactivated', async () => {
    const rule = { id: 'sod-1', roleAId: ROLE_A, roleBId: ROLE_B, active: false };
    const { svc, audit } = build({ findOne: vi.fn(async () => rule) });
    await svc.setActive('sod-1', true, 'admin');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sod_rule.reactivated' }));
  });

  it('is a no-op (no save/audit) when the active state is unchanged', async () => {
    const rule = { id: 'sod-1', roleAId: ROLE_A, roleBId: ROLE_B, active: true };
    const { svc, rules, audit } = build({ findOne: vi.fn(async () => rule) });
    await svc.setActive('sod-1', true, 'admin');
    expect(rules.save).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('404s an unknown rule', async () => {
    const { svc } = build({ findOne: vi.fn(async () => null) });
    await expect(svc.setActive('ghost', false, 'admin')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('list(activeOnly) passes the active filter to the repo', async () => {
    const { svc, rules } = build();
    await svc.list(true);
    expect(rules.find).toHaveBeenCalledWith(expect.objectContaining({ where: { active: true } }));
  });
});

describe('SodService — S045 conflictsFor (grant-time detection)', () => {
  const NEW = ROLE_A;
  const HELD = ROLE_B;

  it('detects a conflict when the user already holds the other role of an active rule', async () => {
    const rule = { id: 'sod-1', roleAId: NEW, roleBId: HELD, active: true };
    const { svc } = build({ find: vi.fn(async () => [rule]) }, 2, [HELD]);
    const conflicts = await svc.conflictsFor('user-1', NEW);
    expect(conflicts).toEqual([{ rule, heldRoleId: HELD }]);
  });

  it('no conflict when the user does NOT hold the other role', async () => {
    const rule = { id: 'sod-1', roleAId: NEW, roleBId: HELD, active: true };
    const { svc } = build({ find: vi.fn(async () => [rule]) }, 2, ['some-other-role']);
    expect(await svc.conflictsFor('user-1', NEW)).toEqual([]);
  });

  it('no rules involving the new role → empty, and the assignments are not even queried', async () => {
    const { svc, assignments } = build({ find: vi.fn(async () => []) });
    expect(await svc.conflictsFor('user-1', NEW)).toEqual([]);
    expect(assignments.find).not.toHaveBeenCalled();
  });

  it('S046 — an in-force exception SUPPRESSES the conflict (the grant may proceed)', async () => {
    const rule = { id: 'sod-1', roleAId: NEW, roleBId: HELD, active: true };
    const { svc } = build({ find: vi.fn(async () => [rule]) }, 2, [HELD], { exists: vi.fn(async () => true) });
    expect(await svc.conflictsFor('user-1', NEW)).toEqual([]); // covered → not a conflict
  });
});

describe('SodService — S046 exception workflow (four-eyes, time-boxed)', () => {
  it('requests a pending exception for an active rule + audits', async () => {
    const { svc, audit } = build({ findOne: vi.fn(async () => ({ id: 'sod-1', active: true })) });
    const exc = await svc.requestException('user-1', 'sod-1', 'need both for month-end close', 'user-1');
    expect(exc.status).toBe('pending');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sod_exception.requested' }));
  });

  it('rejects an exception for an unknown/inactive rule (404)', async () => {
    const { svc } = build({ findOne: vi.fn(async () => null) });
    await expect(svc.requestException('user-1', 'ghost', 'x', 'user-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a duplicate pending/active exception (409)', async () => {
    const { svc } = build(
      { findOne: vi.fn(async () => ({ id: 'sod-1', active: true })) },
      2,
      [],
      { exists: vi.fn(async () => true) },
    );
    await expect(svc.requestException('user-1', 'sod-1', 'x', 'user-1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('approves → active + sets a time-boxed expiry + audits', async () => {
    const exc = { id: 'exc-1', userId: 'user-1', status: 'pending', approvedBy: null, expiresAt: null };
    const { svc, audit } = build({}, 2, [], { findOne: vi.fn(async () => exc) });
    const r = await svc.decideException('exc-1', 'sec-approver', true, 'sec-approver');
    expect(r.status).toBe('active');
    expect(r.expiresAt).toBeInstanceOf(Date);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sod_exception.approved' }));
  });

  it('FOUR-EYES: the user cannot approve their own exception (403, SEC-SOD2)', async () => {
    const exc = { id: 'exc-1', userId: 'user-1', status: 'pending', approvedBy: null, expiresAt: null };
    const { svc } = build({}, 2, [], { findOne: vi.fn(async () => exc) });
    await expect(svc.decideException('exc-1', 'user-1', true, 'user-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies an exception → denied', async () => {
    const exc = { id: 'exc-1', userId: 'user-1', status: 'pending', approvedBy: null, expiresAt: null };
    const { svc, audit } = build({}, 2, [], { findOne: vi.fn(async () => exc) });
    const r = await svc.decideException('exc-1', 'sec-approver', false, 'sec-approver');
    expect(r.status).toBe('denied');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sod_exception.denied' }));
  });

  it('rejects deciding an already-decided exception (409)', async () => {
    const exc = { id: 'exc-1', userId: 'user-1', status: 'active', approvedBy: 'x', expiresAt: new Date() };
    const { svc } = build({}, 2, [], { findOne: vi.fn(async () => exc) });
    await expect(svc.decideException('exc-1', 'sec-approver', true, 'sec-approver')).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('SodService — S047 expiry + standing-violation scan', () => {
  it('expires overdue active exceptions + audits each', async () => {
    const overdue = [{ id: 'e1', userId: 'u1', ruleId: 'r1', status: 'active' }];
    const { svc, audit } = build({}, 2, [], { find: vi.fn(async () => overdue) });
    const n = await svc.sweepExpiredExceptions();
    expect(n).toBe(1);
    expect(overdue[0].status).toBe('expired');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'sod_exception.expired' }));
  });

  it('returns 0 when no exception is overdue', async () => {
    const { svc } = build(); // exceptions.find default → []
    expect(await svc.sweepExpiredExceptions()).toBe(0);
  });

  it('flags a standing violation: a user holding BOTH roles of an active rule with no exception', async () => {
    const rule = { id: 'sod-1', roleAId: ROLE_A, roleBId: ROLE_B, active: true };
    const { svc, assignments } = build({ find: vi.fn(async () => [rule]) });
    assignments.find.mockResolvedValueOnce([
      { userId: 'u1', roleId: ROLE_A, status: 'active' },
      { userId: 'u1', roleId: ROLE_B, status: 'active' },
      { userId: 'u2', roleId: ROLE_A, status: 'active' }, // only one side → not a violation
    ] as any);
    const violations = await svc.scanViolations();
    expect(violations).toEqual([{ userId: 'u1', rule }]);
  });

  it('no violation when an in-force exception covers the pair', async () => {
    const rule = { id: 'sod-1', roleAId: ROLE_A, roleBId: ROLE_B, active: true };
    const { svc, assignments } = build({ find: vi.fn(async () => [rule]) }, 2, [], { exists: vi.fn(async () => true) });
    assignments.find.mockResolvedValueOnce([
      { userId: 'u1', roleId: ROLE_A, status: 'active' },
      { userId: 'u1', roleId: ROLE_B, status: 'active' },
    ] as any);
    expect(await svc.scanViolations()).toEqual([]);
  });

  it('empty when there are no active rules (assignments not even scanned)', async () => {
    const { svc, assignments } = build({ find: vi.fn(async () => []) });
    expect(await svc.scanViolations()).toEqual([]);
    expect(assignments.find).not.toHaveBeenCalled();
  });

  it('S048 report() returns standing violations + in-force exceptions', async () => {
    const activeExc = { id: 'exc-1', status: 'active' };
    const { svc } = build({ find: vi.fn(async () => []) }, 2, [], { find: vi.fn(async () => [activeExc]) });
    const r = await svc.report();
    expect(r.violations).toEqual([]);
    expect(r.activeExceptions).toEqual([activeExc]);
  });
});
