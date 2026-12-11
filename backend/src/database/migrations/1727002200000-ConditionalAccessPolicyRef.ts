import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-08 / S038 (ADR-019) — Conditional Access foundation. An application's `tier` selects which Authentik
 * policy binds at provision (S039); this stores the bound **PolicyBinding id** so the reconcile can detect
 * binding drift. Additive + inert where no app is bound (nullable, no default — an unbound app is `null`).
 */
export class ConditionalAccessPolicyRef1727002200000 implements MigrationInterface {
  name = 'ConditionalAccessPolicyRef1727002200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "application" ADD COLUMN IF NOT EXISTS "authentik_policy_ref" varchar(160)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "application" DROP COLUMN IF EXISTS "authentik_policy_ref"`);
  }
}
