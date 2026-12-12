import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Repository } from 'typeorm';
import { startIntegrationApp, stopIntegrationApp, type IntegrationApp } from './harness.js';
import { Application } from '../../src/catalog/entities/application.entity.js';
import { Role } from '../../src/catalog/entities/role.entity.js';
import { Assignment } from '../../src/catalog/entities/assignment.entity.js';
import { SodService } from '../../src/sod/sod.service.js';

/**
 * L2 — Segregation of Duties standing-violation scan against a real DB. Seeds a toxic role pair + a user
 * holding BOTH roles, then asserts `scanViolations()` flags exactly that user via real cross-table SQL
 * (assignment × sod_rule) — the kind of multi-entity query a mocked unit test can't validate.
 */
describe('L2 integration — SoD scanViolations (real Postgres)', () => {
  let ctx: IntegrationApp;
  let apps: Repository<Application>;
  let roles: Repository<Role>;
  let assignments: Repository<Assignment>;
  let sod: SodService;

  beforeAll(async () => {
    ctx = await startIntegrationApp();
    apps = ctx.ds.getRepository(Application);
    roles = ctx.ds.getRepository(Role);
    assignments = ctx.ds.getRepository(Assignment);
    sod = ctx.app.get(SodService);
  });
  afterAll(async () => stopIntegrationApp(ctx));

  it('flags a user holding both roles of an active rule, and spares a user with only one', async () => {
    const app = await apps.save(apps.create({ name: 'ZZ-Int-SoD', tier: 'internal', authentikAppRef: 'zz-int-sod' }));
    const roleA = await roles.save(
      roles.create({ applicationId: app.id, name: 'Create supplier', owner: '900006', authentikGroupRef: 'GRP_zz_sod_a' }),
    );
    const roleB = await roles.save(
      roles.create({ applicationId: app.id, name: 'Approve payment', owner: '900006', authentikGroupRef: 'GRP_zz_sod_b' }),
    );
    await sod.create({ roleAId: roleA.id, roleBId: roleB.id, severity: 'high', rationale: 'fraud (test)' }, '900001');

    // user 990001 holds BOTH toxic roles -> a standing violation
    await assignments.save(assignments.create({ userId: '990001', roleId: roleA.id, status: 'active' }));
    await assignments.save(assignments.create({ userId: '990001', roleId: roleB.id, status: 'active' }));
    // user 990002 holds only one -> no violation
    await assignments.save(assignments.create({ userId: '990002', roleId: roleA.id, status: 'active' }));

    const violations = await sod.scanViolations();
    // create() may normalise the pair order (unique index), so match the pair order-independently.
    const forPair = violations.filter((v) => {
      const pair = [v.rule.roleAId, v.rule.roleBId];
      return pair.includes(roleA.id) && pair.includes(roleB.id);
    });
    expect(forPair.map((v) => v.userId)).toContain('990001');
    expect(forPair.map((v) => v.userId)).not.toContain('990002');
  });
});
