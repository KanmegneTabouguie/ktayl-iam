import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Repository } from 'typeorm';
import { startIntegrationApp, stopIntegrationApp, type IntegrationApp } from './harness.js';
import { Application } from '../../src/catalog/entities/application.entity.js';
import { Role } from '../../src/catalog/entities/role.entity.js';
import { Assignment } from '../../src/catalog/entities/assignment.entity.js';
import { Recertification } from '../../src/recertification/entities/recertification.entity.js';
import { RecertificationService } from '../../src/recertification/recertification.service.js';

/**
 * L2 — access recertification against a real DB. Seeds an active assignment whose clock is older than the
 * interval and asserts `openDue()` opens exactly one review item routed to the role owner, is idempotent
 * (no duplicate on re-run), and leaves a recently-certified assignment untouched. Exercises the real
 * "due" query (coalesce clock) + the pending-item guard.
 */
describe('L2 integration — recertification openDue (real Postgres)', () => {
  let ctx: IntegrationApp;
  let apps: Repository<Application>;
  let roles: Repository<Role>;
  let assignments: Repository<Assignment>;
  let recerts: Repository<Recertification>;
  let recert: RecertificationService;

  const OLD = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000); // > 365d interval -> due
  const RECENT = new Date();

  beforeAll(async () => {
    ctx = await startIntegrationApp();
    apps = ctx.ds.getRepository(Application);
    roles = ctx.ds.getRepository(Role);
    assignments = ctx.ds.getRepository(Assignment);
    recerts = ctx.ds.getRepository(Recertification);
    recert = ctx.app.get(RecertificationService);
  });
  afterAll(async () => stopIntegrationApp(ctx));

  it('opens one review item for a due assignment (routed to the role owner), idempotently', async () => {
    const app = await apps.save(apps.create({ name: 'ZZ-Int-Recert', tier: 'internal', authentikAppRef: 'zz-int-recert' }));
    const role = await roles.save(
      roles.create({ applicationId: app.id, name: 'Member', owner: '900042', authentikGroupRef: 'GRP_zz_recert' }),
    );
    const due = await assignments.save(
      assignments.create({ userId: '990010', roleId: role.id, status: 'active', lastCertifiedAt: OLD }),
    );
    const fresh = await assignments.save(
      assignments.create({ userId: '990011', roleId: role.id, status: 'active', lastCertifiedAt: RECENT }),
    );

    const opened = await recert.openDue();
    expect(opened).toBeGreaterThanOrEqual(1);

    const items = await recerts.find({ where: { assignmentId: due.id } });
    expect(items).toHaveLength(1);
    expect(items[0].reviewer).toBe('900042'); // the role owner
    expect(items[0].status).toBe('pending');

    // the recently-certified assignment is NOT due
    expect(await recerts.find({ where: { assignmentId: fresh.id } })).toHaveLength(0);

    // idempotent: a second pass opens no duplicate for the already-pending item
    await recert.openDue();
    expect(await recerts.find({ where: { assignmentId: due.id } })).toHaveLength(1);
  });
});
