import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-05 / S044 (ADR-021) — the `sod_rule` table: the catalog of **toxic role pairs** (Segregation of
 * Duties). The pair is stored normalised (`role_a_id <= role_b_id`) with a **unique index** so `A⊗B` and
 * `B⊗A` are one rule. Both columns FK to `role` (ON DELETE CASCADE — a rule is meaningless if a role is
 * gone). Additive + inert where no rule exists.
 */
export class SodRule1727002300000 implements MigrationInterface {
  name = 'SodRule1727002300000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE IF NOT EXISTS "sod_rule" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "role_a_id" uuid NOT NULL,
        "role_b_id" uuid NOT NULL,
        "severity" varchar(10) NOT NULL,
        "rationale" text NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_sod_rule_role_a" FOREIGN KEY ("role_a_id") REFERENCES "role" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_sod_rule_role_b" FOREIGN KEY ("role_b_id") REFERENCES "role" ("id") ON DELETE CASCADE,
        CONSTRAINT "chk_sod_rule_distinct" CHECK ("role_a_id" <> "role_b_id")
      )
    `);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_sod_rule_pair" ON "sod_rule" ("role_a_id", "role_b_id")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "uq_sod_rule_pair"`);
    await q.query(`DROP TABLE IF EXISTS "sod_rule"`);
  }
}
