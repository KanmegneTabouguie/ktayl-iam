import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { SodService } from './sod.service.js';

function build(ruleOverrides: Record<string, any> = {}, roleCount = 2, heldRoleIds: string[] = []) {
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
  const audit = { record: vi.fn(async () => {}) };
  const svc = new SodService(rules as any, roles as any, assignments as any, audit as any);
  return { svc, rules, roles, assignments, audit };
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
});
