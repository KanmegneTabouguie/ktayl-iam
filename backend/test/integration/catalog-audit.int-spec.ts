import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Repository } from 'typeorm';
import { startIntegrationApp, stopIntegrationApp, type IntegrationApp } from './harness.js';
import { Application } from '../../src/catalog/entities/application.entity.js';
import { Role } from '../../src/catalog/entities/role.entity.js';
import { Assignment } from '../../src/catalog/entities/assignment.entity.js';
import { AuditLog } from '../../src/catalog/entities/audit-log.entity.js';
import { AuditService } from '../../src/catalog/audit.service.js';

/**
 * L2 — catalog persistence + the DB-level append-only audit guarantee. Exercises the real schema:
 * app → role → assignment relations/FKs, the ON DELETE CASCADE, and the PostgreSQL rewrite RULES that
 * make UPDATE/DELETE on audit_log no-ops (threat T8) — none of which a mocked unit test can prove.
 */
describe('L2 integration — catalog + append-only audit (real Postgres)', () => {
  let ctx: IntegrationApp;
  let apps: Repository<Application>;
  let roles: Repository<Role>;
  let assignments: Repository<Assignment>;
  let auditRepo: Repository<AuditLog>;
  let audit: AuditService;

  beforeAll(async () => {
    ctx = await startIntegrationApp();
    apps = ctx.ds.getRepository(Application);
    roles = ctx.ds.getRepository(Role);
    assignments = ctx.ds.getRepository(Assignment);
    auditRepo = ctx.ds.getRepository(AuditLog);
    audit = ctx.app.get(AuditService);
  });
  afterAll(async () => stopIntegrationApp(ctx));

  it('persists app → role → assignment with the relations loading back', async () => {
    const app = await apps.save(apps.create({ name: 'ZZ-Int-Relations', tier: 'internal', authentikAppRef: 'zz-int-relations' }));
    const role = await roles.save(
      roles.create({ applicationId: app.id, name: 'Viewer', owner: '900006', authentikGroupRef: 'GRP_grafana_viewer' }),
    );
    await assignments.save(assignments.create({ userId: '100001', roleId: role.id, status: 'active' }));

    const loaded = await assignments.findOne({
      where: { userId: '100001' },
      relations: { role: { application: true } },
    });
    expect(loaded).toBeTruthy();
    expect(loaded!.role.name).toBe('Viewer');
    expect(loaded!.role.application.name).toBe('ZZ-Int-Relations');
  });

  it('ON DELETE CASCADE: deleting an application removes its roles', async () => {
    const app = await apps.save(apps.create({ name: 'ZZ-Int-Cascade', tier: 'public', authentikAppRef: 'zz-int-cascade' }));
    const role = await roles.save(
      roles.create({ applicationId: app.id, name: 'Member', owner: '900006', authentikGroupRef: 'GRP_cascade' }),
    );
    await apps.delete({ id: app.id });
    expect(await roles.findOne({ where: { id: role.id } })).toBeNull();
  });

  it('audit_log is append-only at the DB level: UPDATE and DELETE are no-ops', async () => {
    await audit.record({ actor: '900001', action: 'test.event', entityType: 'test', entityId: 'e1', detail: { v: 1 } });
    const row = await auditRepo.findOneOrFail({ where: { action: 'test.event' } });

    // Raw UPDATE — the rewrite RULE turns it into DO INSTEAD NOTHING (no error, no change).
    await ctx.ds.query(`UPDATE audit_log SET action = 'tampered' WHERE id = $1`, [row.id]);
    const afterUpdate = await auditRepo.findOneOrFail({ where: { id: row.id } });
    expect(afterUpdate.action).toBe('test.event'); // unchanged

    // Raw DELETE — likewise a no-op; the evidence row survives.
    await ctx.ds.query(`DELETE FROM audit_log WHERE id = $1`, [row.id]);
    expect(await auditRepo.findOne({ where: { id: row.id } })).not.toBeNull();
  });
});
