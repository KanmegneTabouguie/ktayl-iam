import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-07 / S031 (ADR-018) — PIM foundation. A role can be flagged **privileged/JIT** with an
 * **activation policy**; a user is then assigned as **eligible** (no standing membership) and must
 * *activate* it for a bounded window (S032+). Additive + inert where no role is privileged
 * (`privileged` defaults false). The `assignment.status` **`eligible`** value needs **no schema
 * change** — `status` is already a `varchar`, so the new value is accepted as-is.
 */
export class PrivilegedRolePim1727002000000 implements MigrationInterface {
  name = 'PrivilegedRolePim1727002000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "role" ADD COLUMN IF NOT EXISTS "privileged" boolean NOT NULL DEFAULT false`);
    await q.query(`ALTER TABLE "role" ADD COLUMN IF NOT EXISTS "activation_max_hours" int`);
    await q.query(`ALTER TABLE "role" ADD COLUMN IF NOT EXISTS "activation_requires_approval" boolean NOT NULL DEFAULT false`);
    await q.query(`ALTER TABLE "role" ADD COLUMN IF NOT EXISTS "activation_requires_mfa" boolean NOT NULL DEFAULT false`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "role" DROP COLUMN IF EXISTS "activation_requires_mfa"`);
    await q.query(`ALTER TABLE "role" DROP COLUMN IF EXISTS "activation_requires_approval"`);
    await q.query(`ALTER TABLE "role" DROP COLUMN IF EXISTS "activation_max_hours"`);
    await q.query(`ALTER TABLE "role" DROP COLUMN IF EXISTS "privileged"`);
  }
}
