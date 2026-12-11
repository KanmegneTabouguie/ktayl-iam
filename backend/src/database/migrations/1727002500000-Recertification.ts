import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-03 / S050 (ADR-022) — access recertification foundation: the `assignment.last_certified_at` clock +
 * the `recertification` review-item table (FK to assignment, ON DELETE CASCADE; indexed on (status, due_at)
 * for the auto-revoke sweep). Additive + inert where no assignment exists.
 */
export class Recertification1727002500000 implements MigrationInterface {
  name = 'Recertification1727002500000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "assignment" ADD COLUMN IF NOT EXISTS "last_certified_at" timestamptz`);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "recertification" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "assignment_id" uuid NOT NULL,
        "reviewer" varchar(32) NOT NULL,
        "due_at" timestamptz NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "decided_by" varchar(32),
        "decided_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_recertification_assignment" FOREIGN KEY ("assignment_id")
          REFERENCES "assignment" ("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_recertification_status_due" ON "recertification" ("status", "due_at")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "idx_recertification_status_due"`);
    await q.query(`DROP TABLE IF EXISTS "recertification"`);
    await q.query(`ALTER TABLE "assignment" DROP COLUMN IF EXISTS "last_certified_at"`);
  }
}
