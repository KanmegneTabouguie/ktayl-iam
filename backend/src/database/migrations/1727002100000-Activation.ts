import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-07 / S032 (ADR-018) — the `activation` table: a bounded JIT window on an eligible privileged
 * assignment (reason, requested hours, started/expires, status, approval + step-up slots for S033).
 * Indexed on `(status, expires_at)` so the S034 expiry sweep finds `active` windows cheaply.
 */
export class Activation1727002100000 implements MigrationInterface {
  name = 'Activation1727002100000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE IF NOT EXISTS "activation" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "assignment_id" uuid NOT NULL,
        "activated_by" varchar(32) NOT NULL,
        "reason" text NOT NULL,
        "requested_hours" int NOT NULL,
        "started_at" timestamptz,
        "expires_at" timestamptz,
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "approved_by" varchar(32),
        "step_up_verified" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_activation_assignment" FOREIGN KEY ("assignment_id")
          REFERENCES "assignment" ("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_activation_status_expires" ON "activation" ("status", "expires_at")`);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_activation_activated_by" ON "activation" ("activated_by")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "idx_activation_activated_by"`);
    await q.query(`DROP INDEX IF EXISTS "idx_activation_status_expires"`);
    await q.query(`DROP TABLE IF EXISTS "activation"`);
  }
}
