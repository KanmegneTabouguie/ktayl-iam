import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-05 / S046 (ADR-021) — the `sod_exception` table: a governed, time-boxed, justified override that
 * lets a user hold a toxic role pair despite the SoD rule. FK to `sod_rule` (ON DELETE CASCADE). Indexed on
 * `(user_id, status)` so the grant check + scan find in-force exceptions cheaply. Additive + inert where none.
 */
export class SodException1727002400000 implements MigrationInterface {
  name = 'SodException1727002400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE IF NOT EXISTS "sod_exception" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" varchar(32) NOT NULL,
        "rule_id" uuid NOT NULL,
        "justification" text NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "requested_by" varchar(32) NOT NULL,
        "approved_by" varchar(32),
        "expires_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_sod_exception_rule" FOREIGN KEY ("rule_id") REFERENCES "sod_rule" ("id") ON DELETE CASCADE
      )
    `);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_sod_exception_user_status" ON "sod_exception" ("user_id", "status")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "idx_sod_exception_user_status"`);
    await q.query(`DROP TABLE IF EXISTS "sod_exception"`);
  }
}
